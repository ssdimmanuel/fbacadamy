import type { IncomingMessage, ServerResponse } from "node:http";
import {
  calculateAge,
  generateEnrollmentCode,
  getDb,
  syncUpcomingSessions,
} from "../src/lib/db.ts";
import {
  getDayName,
  getWeekNumberFromToday,
  toIsoDate,
} from "../src/lib/sessions.ts";

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, any>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse) {
  const method = (req.method || "GET").toUpperCase();
  const url = new URL(req.url || "/", "http://localhost");
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const db = getDb();

  // GET /api/dashboard
  if (pathname === "/dashboard" && method === "GET") {
    const studentStats = db
      .prepare(`
        SELECT
          COUNT(*) as totalStudents,
          SUM(CASE WHEN enrollment_status = 'Approved' THEN 1 ELSE 0 END) as approvedStudents,
          SUM(CASE WHEN enrollment_status = 'Pending' THEN 1 ELSE 0 END) as pendingStudents,
          SUM(CASE WHEN enrollment_status = 'Waitlisted' THEN 1 ELSE 0 END) as waitlistedStudents,
          COALESCE(SUM(amount_paid), 0) as totalRevenue,
          COALESCE(SUM(CASE WHEN enrollment_status IN ('Approved', 'Pending') THEN MAX(fee_amount - amount_paid, 0) ELSE 0 END), 0) as pendingFees
        FROM students
      `)
      .get() as Record<string, number>;

    const batchStats = db
      .prepare(`SELECT COUNT(*) as activeBatches FROM batches WHERE status != 'Closed'`)
      .get() as { activeBatches: number };

    const coachStats = db
      .prepare(`SELECT COUNT(*) as totalCoaches FROM coaches`)
      .get() as { totalCoaches: number };

    const attStats = db
      .prepare(`
        SELECT
          COUNT(*) as totalRecords,
          SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) as attendedRecords
        FROM attendance
      `)
      .get() as { totalRecords: number; attendedRecords: number | null };

    const attendanceRate =
      attStats.totalRecords > 0
        ? Math.round(((attStats.attendedRecords ?? 0) / attStats.totalRecords) * 100)
        : 0;

    return sendJson(res, 200, {
      totalStudents: studentStats.totalStudents ?? 0,
      approvedStudents: studentStats.approvedStudents ?? 0,
      pendingStudents: studentStats.pendingStudents ?? 0,
      waitlistedStudents: studentStats.waitlistedStudents ?? 0,
      activeBatches: batchStats.activeBatches ?? 0,
      totalCoaches: coachStats.totalCoaches ?? 0,
      totalRevenue: studentStats.totalRevenue ?? 0,
      pendingFees: studentStats.pendingFees ?? 0,
      attendanceRate,
    });
  }

  // /api/batches
  if (pathname === "/batches" && method === "GET") {
    const batches = db
      .prepare(`
        SELECT
          b.*,
          c.name as coach_name,
          (SELECT COUNT(*) FROM students s WHERE s.batch_id = b.id AND s.enrollment_status IN ('Approved', 'Pending')) as enrolled_count,
          (SELECT COUNT(*) FROM students s WHERE s.batch_id = b.id AND s.enrollment_status = 'Waitlisted') as waitlisted_count
        FROM batches b
        LEFT JOIN coaches c ON b.coach_id = c.id
        ORDER BY b.min_age ASC, b.id ASC
      `)
      .all();
    return sendJson(res, 200, { batches });
  }

  if (pathname === "/batches" && method === "POST") {
    const body = await readJsonBody(req);
    const {
      name,
      age_group,
      min_age,
      max_age,
      schedule_days,
      time_slot,
      field_location,
      capacity,
      monthly_fee,
      coach_id,
      status = "Open",
    } = body;

    if (!name || !age_group || !schedule_days || !time_slot || !field_location) {
      return sendJson(res, 400, { error: "Missing required batch fields" });
    }

    const result = db
      .prepare(`
        INSERT INTO batches (name, age_group, min_age, max_age, schedule_days, time_slot, field_location, capacity, monthly_fee, coach_id, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        String(name).trim(),
        String(age_group).trim(),
        Number(min_age) || 6,
        Number(max_age) || 18,
        String(schedule_days).trim(),
        String(time_slot).trim(),
        String(field_location).trim(),
        Math.max(1, Number(capacity) || 16),
        Math.max(0, Number(monthly_fee) || 100),
        coach_id ? Number(coach_id) : null,
        String(status)
      );

    syncUpcomingSessions(db, 28);

    const created = db
      .prepare(`
        SELECT b.*, c.name as coach_name, 0 as enrolled_count, 0 as waitlisted_count
        FROM batches b
        LEFT JOIN coaches c ON b.coach_id = c.id
        WHERE b.id = ?
      `)
      .get(Number(result.lastInsertRowid));

    return sendJson(res, 201, { batch: created });
  }

  // /api/batches/:id
  const batchMatch = pathname.match(/^\/batches\/(\d+)$/);
  if (batchMatch) {
    const batchId = Number(batchMatch[1]);
    if (method === "PATCH") {
      const body = await readJsonBody(req);
      const existing = db.prepare("SELECT * FROM batches WHERE id = ?").get(batchId) as
        | {
            name: string;
            age_group: string;
            min_age: number;
            max_age: number;
            schedule_days: string;
            time_slot: string;
            field_location: string;
            capacity: number;
            monthly_fee: number;
            coach_id: number | null;
            status: string;
          }
        | undefined;
      if (!existing) return sendJson(res, 404, { error: "Batch not found" });

      db.prepare(`
        UPDATE batches
        SET name = ?, age_group = ?, min_age = ?, max_age = ?,
            schedule_days = ?, time_slot = ?, field_location = ?,
            capacity = ?, monthly_fee = ?, coach_id = ?, status = ?
        WHERE id = ?
      `).run(
        String(body.name ?? existing.name),
        String(body.age_group ?? existing.age_group),
        body.min_age !== undefined ? Number(body.min_age) : existing.min_age,
        body.max_age !== undefined ? Number(body.max_age) : existing.max_age,
        String(body.schedule_days ?? existing.schedule_days),
        String(body.time_slot ?? existing.time_slot),
        String(body.field_location ?? existing.field_location),
        body.capacity !== undefined ? Number(body.capacity) : existing.capacity,
        body.monthly_fee !== undefined ? Number(body.monthly_fee) : existing.monthly_fee,
        body.coach_id !== undefined ? (body.coach_id ? Number(body.coach_id) : null) : existing.coach_id,
        String(body.status ?? existing.status),
        batchId
      );

      syncUpcomingSessions(db, 28);

      const updated = db
        .prepare(`
          SELECT b.*, c.name as coach_name,
            (SELECT COUNT(*) FROM students s WHERE s.batch_id = b.id AND s.enrollment_status IN ('Approved', 'Pending')) as enrolled_count,
            (SELECT COUNT(*) FROM students s WHERE s.batch_id = b.id AND s.enrollment_status = 'Waitlisted') as waitlisted_count
          FROM batches b
          LEFT JOIN coaches c ON b.coach_id = c.id
          WHERE b.id = ?
        `)
        .get(batchId);
      return sendJson(res, 200, { batch: updated });
    }

    if (method === "DELETE") {
      db.prepare("DELETE FROM batches WHERE id = ?").run(batchId);
      return sendJson(res, 200, { deleted: true });
    }
  }

  // /api/coaches
  if (pathname === "/coaches" && method === "GET") {
    const coaches = db
      .prepare(`
        SELECT c.*, (SELECT COUNT(*) FROM batches b WHERE b.coach_id = c.id) as batch_count
        FROM coaches c
        ORDER BY c.name ASC
      `)
      .all();
    return sendJson(res, 200, { coaches });
  }

  if (pathname === "/coaches" && method === "POST") {
    const body = await readJsonBody(req);
    const { name, email, phone, certification, specialty } = body;
    if (!name || !email || !phone) {
      return sendJson(res, 400, { error: "Name, email, and phone are required" });
    }
    const result = db
      .prepare(`
        INSERT INTO coaches (name, email, phone, certification, specialty)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(
        String(name).trim(),
        String(email).trim(),
        String(phone).trim(),
        String(certification || "USSF Grassroots").trim(),
        String(specialty || "General Youth Coaching").trim()
      );
    const coach = db
      .prepare("SELECT *, 0 as batch_count FROM coaches WHERE id = ?")
      .get(Number(result.lastInsertRowid));
    return sendJson(res, 201, { coach });
  }

  const coachMatch = pathname.match(/^\/coaches\/(\d+)$/);
  if (coachMatch && method === "DELETE") {
    db.prepare("DELETE FROM coaches WHERE id = ?").run(Number(coachMatch[1]));
    return sendJson(res, 200, { deleted: true });
  }

  // /api/students
  if (pathname === "/students" && method === "GET") {
    const batchId = url.searchParams.get("batchId");
    const status = url.searchParams.get("status");
    const paymentStatus = url.searchParams.get("paymentStatus");
    const search = url.searchParams.get("search");

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (batchId && batchId !== "all") {
      conditions.push("s.batch_id = ?");
      params.push(Number(batchId));
    }
    if (status && status !== "all") {
      conditions.push("s.enrollment_status = ?");
      params.push(status);
    }
    if (paymentStatus && paymentStatus !== "all") {
      conditions.push("s.payment_status = ?");
      params.push(paymentStatus);
    }
    if (search && search.trim()) {
      conditions.push(
        "(s.student_name LIKE ? OR s.parent_name LIKE ? OR s.enrollment_code LIKE ? OR s.parent_email LIKE ?)"
      );
      const q = `%${search.trim()}%`;
      params.push(q, q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const students = db
      .prepare(`
        SELECT s.*, b.name as batch_name, b.age_group as age_group
        FROM students s
        LEFT JOIN batches b ON s.batch_id = b.id
        ${whereClause}
        ORDER BY s.id DESC
      `)
      .all(...params);
    return sendJson(res, 200, { students });
  }

  if (pathname === "/students" && method === "POST") {
    const body = await readJsonBody(req);
    const {
      student_name,
      date_of_birth,
      gender,
      preferred_position = "Undecided",
      skill_level = "Beginner",
      jersey_size = "YM",
      parent_name,
      parent_email,
      parent_phone,
      emergency_contact,
      medical_notes = "",
      batch_id,
    } = body;

    if (!student_name || !date_of_birth || !parent_name || !parent_email || !parent_phone || !batch_id) {
      return sendJson(res, 400, { error: "Please complete all required player, parent, and batch fields." });
    }

    const batch = db
      .prepare(`
        SELECT b.*,
          (SELECT COUNT(*) FROM students s WHERE s.batch_id = b.id AND s.enrollment_status IN ('Approved', 'Pending')) as enrolled_count
        FROM batches b
        WHERE b.id = ?
      `)
      .get(Number(batch_id)) as
      | { id: number; name: string; capacity: number; monthly_fee: number; enrolled_count: number; status: string }
      | undefined;

    if (!batch) return sendJson(res, 404, { error: "Selected batch was not found." });
    if (batch.status === "Closed") {
      return sendJson(res, 400, { error: "This batch is currently closed for enrollment." });
    }

    const age = calculateAge(String(date_of_birth));
    const enrollmentCode = generateEnrollmentCode(db);
    const isFull = batch.enrolled_count >= batch.capacity || batch.status === "Full";
    const enrollmentStatus = isFull ? "Waitlisted" : "Pending";

    const result = db
      .prepare(`
        INSERT INTO students (
          enrollment_code, student_name, date_of_birth, age, gender,
          preferred_position, skill_level, jersey_size,
          parent_name, parent_email, parent_phone, emergency_contact, medical_notes,
          batch_id, enrollment_status, payment_status, fee_amount, amount_paid
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, 0)
      `)
      .run(
        enrollmentCode,
        String(student_name).trim(),
        String(date_of_birth),
        age,
        String(gender || "Not specified"),
        String(preferred_position),
        String(skill_level),
        String(jersey_size),
        String(parent_name).trim(),
        String(parent_email).trim(),
        String(parent_phone).trim(),
        String(emergency_contact || parent_phone).trim(),
        String(medical_notes || "").trim(),
        batch.id,
        enrollmentStatus,
        batch.monthly_fee
      );

    const created = db
      .prepare(`
        SELECT s.*, b.name as batch_name, b.age_group as age_group
        FROM students s
        LEFT JOIN batches b ON s.batch_id = b.id
        WHERE s.id = ?
      `)
      .get(Number(result.lastInsertRowid));

    return sendJson(res, 201, { student: created, waitlisted: isFull });
  }

  // /api/students/:id
  const studentMatch = pathname.match(/^\/students\/(\d+)$/);
  if (studentMatch) {
    const studentId = Number(studentMatch[1]);
    if (method === "PATCH") {
      const body = await readJsonBody(req);
      const existing = db.prepare("SELECT * FROM students WHERE id = ?").get(studentId) as
        | Record<string, unknown>
        | undefined;
      if (!existing) return sendJson(res, 404, { error: "Student not found" });

      let feeAmount = Number(existing.fee_amount ?? 0);
      let nextBatchId = existing.batch_id as number | null;
      if (body.batch_id !== undefined) {
        nextBatchId = body.batch_id ? Number(body.batch_id) : null;
        if (nextBatchId) {
          const batch = db.prepare("SELECT monthly_fee FROM batches WHERE id = ?").get(nextBatchId) as
            | { monthly_fee: number }
            | undefined;
          if (batch && body.fee_amount === undefined) {
            feeAmount = batch.monthly_fee;
          }
        }
      }
      if (body.fee_amount !== undefined) feeAmount = Number(body.fee_amount);

      const amountPaid =
        body.amount_paid !== undefined ? Number(body.amount_paid) : Number(existing.amount_paid ?? 0);

      let paymentStatus = String(body.payment_status ?? existing.payment_status);
      if (body.amount_paid !== undefined && body.payment_status === undefined) {
        if (amountPaid <= 0) paymentStatus = "Pending";
        else if (amountPaid >= feeAmount) paymentStatus = "Paid";
        else paymentStatus = "Partial";
      }

      const paidAt =
        body.paid_at !== undefined
          ? String(body.paid_at)
          : paymentStatus === "Paid" && !existing.paid_at
          ? new Date().toISOString().slice(0, 10)
          : String(existing.paid_at ?? "");

      db.prepare(`
        UPDATE students
        SET batch_id = ?, enrollment_status = ?, payment_status = ?,
            fee_amount = ?, amount_paid = ?, payment_method = ?,
            payment_reference = ?, paid_at = ?, medical_notes = ?
        WHERE id = ?
      `).run(
        nextBatchId,
        String(body.enrollment_status ?? existing.enrollment_status),
        paymentStatus,
        feeAmount,
        amountPaid,
        body.payment_method !== undefined ? String(body.payment_method) : String(existing.payment_method ?? ""),
        body.payment_reference !== undefined ? String(body.payment_reference) : String(existing.payment_reference ?? ""),
        paidAt,
        body.medical_notes !== undefined ? String(body.medical_notes) : String(existing.medical_notes ?? ""),
        studentId
      );

      const updated = db
        .prepare(`
          SELECT s.*, b.name as batch_name, b.age_group as age_group
          FROM students s
          LEFT JOIN batches b ON s.batch_id = b.id
          WHERE s.id = ?
        `)
        .get(studentId);
      return sendJson(res, 200, { student: updated });
    }

    if (method === "DELETE") {
      db.prepare("DELETE FROM students WHERE id = ?").run(studentId);
      return sendJson(res, 200, { deleted: true });
    }
  }

  // /api/attendance
  if (pathname === "/attendance" && method === "GET") {
    const batchId = Number(url.searchParams.get("batchId"));
    const date = url.searchParams.get("date") || new Date().toISOString().slice(0, 10);
    if (!Number.isInteger(batchId) || batchId <= 0) {
      return sendJson(res, 400, { error: "Valid batchId is required" });
    }

    const roster = db
      .prepare(`
        SELECT
          s.id as student_id,
          s.student_name,
          s.enrollment_code,
          s.preferred_position,
          s.medical_notes,
          a.id as attendance_id,
          COALESCE(a.status, 'Present') as status,
          COALESCE(a.notes, '') as notes,
          CASE WHEN a.id IS NOT NULL THEN 1 ELSE 0 END as is_recorded
        FROM students s
        LEFT JOIN attendance a
          ON a.student_id = s.id AND a.batch_id = ? AND a.session_date = ?
        WHERE s.batch_id = ? AND s.enrollment_status = 'Approved'
        ORDER BY s.student_name ASC
      `)
      .all(batchId, date, batchId);

    const recentSessions = db
      .prepare(`
        SELECT
          session_date,
          COUNT(*) as total,
          SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present,
          SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END) as late,
          SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) as absent
        FROM attendance
        WHERE batch_id = ?
        GROUP BY session_date
        ORDER BY session_date DESC
        LIMIT 8
      `)
      .all(batchId);

    return sendJson(res, 200, { date, batchId, roster, recentSessions });
  }

  if (pathname === "/attendance" && method === "POST") {
    const body = await readJsonBody(req);
    const { batchId, date, records } = body as {
      batchId: number;
      date: string;
      records: Array<{ student_id: number; status: string; notes?: string }>;
    };

    if (!batchId || !date || !Array.isArray(records)) {
      return sendJson(res, 400, { error: "batchId, date, and records are required" });
    }

    const upsert = db.prepare(`
      INSERT INTO attendance (batch_id, student_id, session_date, status, notes, recorded_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(batch_id, student_id, session_date)
      DO UPDATE SET status = excluded.status, notes = excluded.notes, recorded_at = datetime('now')
    `);

    for (const rec of records) {
      upsert.run(Number(batchId), Number(rec.student_id), String(date), String(rec.status), String(rec.notes ?? ""));
    }

    return sendJson(res, 200, { saved: records.length, date, batchId });
  }

  // /api/sessions
  if (pathname === "/sessions" && method === "GET") {
    syncUpcomingSessions(db, 28);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + 27);

    const rows = db
      .prepare(`
        SELECT
          cs.id,
          cs.batch_id,
          b.name as batch_name,
          b.age_group as age_group,
          COALESCE(c.name, bc.name) as coach_name,
          cs.field_location,
          cs.time_slot,
          cs.session_date,
          cs.status,
          cs.cancel_reason,
          cs.cancelled_at
        FROM coaching_sessions cs
        JOIN batches b ON cs.batch_id = b.id
        LEFT JOIN coaches c ON cs.coach_id = c.id
        LEFT JOIN coaches bc ON b.coach_id = bc.id
        WHERE cs.session_date >= ? AND cs.session_date <= ?
        ORDER BY cs.session_date ASC, cs.time_slot ASC, b.min_age ASC
      `)
      .all(toIsoDate(today), toIsoDate(endDate)) as Array<{
        id: number;
        batch_id: number;
        batch_name: string;
        age_group: string;
        coach_name: string | null;
        field_location: string;
        time_slot: string;
        session_date: string;
        status: "Scheduled" | "Cancelled";
        cancel_reason: string;
        cancelled_at: string;
      }>;

    const sessions = rows.map((row) => ({
      ...row,
      key: `${row.batch_id}::${row.session_date}`,
      day_name: getDayName(row.session_date),
      week_number: getWeekNumberFromToday(row.session_date),
    }));

    return sendJson(res, 200, { sessions });
  }

  if (pathname === "/sessions" && method === "POST") {
    const body = await readJsonBody(req);
    const { batch_id, session_date, time_slot, field_location } = body;
    if (!batch_id || !session_date) {
      return sendJson(res, 400, { error: "Batch and session date are required." });
    }
    const batch = db
      .prepare("SELECT id, time_slot, field_location, coach_id FROM batches WHERE id = ?")
      .get(Number(batch_id)) as
      | { id: number; time_slot: string; field_location: string; coach_id: number | null }
      | undefined;
    if (!batch) return sendJson(res, 404, { error: "Batch not found." });

    db.prepare(`
      INSERT INTO coaching_sessions (batch_id, session_date, time_slot, field_location, coach_id, status)
      VALUES (?, ?, ?, ?, ?, 'Scheduled')
      ON CONFLICT(batch_id, session_date)
      DO UPDATE SET time_slot = excluded.time_slot, field_location = excluded.field_location, status = 'Scheduled', cancel_reason = '', cancelled_at = ''
    `).run(
      batch.id,
      String(session_date),
      String(time_slot || batch.time_slot),
      String(field_location || batch.field_location),
      batch.coach_id
    );

    return sendJson(res, 201, { created: true });
  }

  if (pathname === "/sessions/sync" && method === "POST") {
    const added = syncUpcomingSessions(db, 28);
    return sendJson(res, 200, { added });
  }

  // /api/sessions/cancellations
  if (pathname === "/sessions/cancellations" && method === "GET") {
    const cancellations = db
      .prepare("SELECT batch_id, session_date, cancel_reason, cancelled_at FROM coaching_sessions WHERE status = 'Cancelled' ORDER BY session_date ASC")
      .all();
    return sendJson(res, 200, { cancellations });
  }

  if (pathname === "/sessions/cancel" && method === "POST") {
    const body = await readJsonBody(req);
    const { batch_id, session_date, cancel_reason } = body;
    if (!batch_id || !session_date || !String(cancel_reason || "").trim()) {
      return sendJson(res, 400, { error: "Batch, session date, and cancellation reason are required." });
    }

    const batch = db
      .prepare("SELECT time_slot, field_location, coach_id FROM batches WHERE id = ?")
      .get(Number(batch_id)) as
      | { time_slot: string; field_location: string; coach_id: number | null }
      | undefined;

    db.prepare(`
      INSERT INTO coaching_sessions (batch_id, session_date, time_slot, field_location, coach_id, status, cancel_reason, cancelled_at)
      VALUES (?, ?, ?, ?, ?, 'Cancelled', ?, datetime('now'))
      ON CONFLICT(batch_id, session_date)
      DO UPDATE SET status = 'Cancelled', cancel_reason = excluded.cancel_reason, cancelled_at = datetime('now')
    `).run(
      Number(batch_id),
      String(session_date),
      batch?.time_slot ?? "",
      batch?.field_location ?? "",
      batch?.coach_id ?? null,
      String(cancel_reason).trim()
    );

    const cancellation = db
      .prepare("SELECT * FROM coaching_sessions WHERE batch_id = ? AND session_date = ?")
      .get(Number(batch_id), String(session_date));
    return sendJson(res, 200, { cancellation });
  }

  if (pathname === "/sessions/restore" && method === "POST") {
    const body = await readJsonBody(req);
    const { batch_id, session_date } = body;
    if (!batch_id || !session_date) {
      return sendJson(res, 400, { error: "Batch and session date are required." });
    }
    db.prepare(`
      UPDATE coaching_sessions
      SET status = 'Scheduled', cancel_reason = '', cancelled_at = ''
      WHERE batch_id = ? AND session_date = ?
    `).run(Number(batch_id), String(session_date));
    db.prepare("DELETE FROM session_cancellations WHERE batch_id = ? AND session_date = ?").run(
      Number(batch_id),
      String(session_date)
    );
    return sendJson(res, 200, { restored: true });
  }

  return sendJson(res, 404, { error: `Unknown API route: ${method} /api${pathname}` });
}
