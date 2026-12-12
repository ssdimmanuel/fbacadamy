import type {
  AttendanceStatus,
  Batch,
  Coach,
  DashboardSummary,
  EnrollmentStatus,
  PaymentStatus,
  SessionCancellation,
  Student,
  UpcomingSession,
} from "./types";
import {
  getDayName,
  getWeekNumberFromToday,
  parseScheduleDays,
  toIsoDate,
} from "./sessions";

const STORAGE_KEY = "pitchside_academy_store_v1";

interface LocalAttendanceRow {
  batch_id: number;
  student_id: number;
  session_date: string;
  status: AttendanceStatus;
  notes: string;
  recorded_at: string;
}

interface LocalCoachingSession {
  batch_id: number;
  session_date: string;
  time_slot: string;
  field_location: string;
  coach_id: number | null;
  status: "Scheduled" | "Cancelled";
  cancel_reason: string;
  cancelled_at: string;
}

interface LocalStore {
  coaches: Coach[];
  batches: Batch[];
  students: Student[];
  attendance: LocalAttendanceRow[];
  session_cancellations?: SessionCancellation[];
  coaching_sessions?: LocalCoachingSession[];
}

function getToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function calcAge(dob: string): number {
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 10;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return Math.max(3, age);
}

function createSeedStore(): LocalStore {
  const today = getToday();
  const now = new Date().toISOString();

  const coaches: Coach[] = [
    { id: 1, name: "Coach Karthik Sundaram", email: "karthik.s@pitchside.in", phone: "+91 98401 44101", certification: "AFC A License", specialty: "Tactical & Attacking Play", created_at: now },
    { id: 2, name: "Coach Ananya Krishnan", email: "ananya.k@pitchside.in", phone: "+91 98401 44102", certification: "AIFF C / AFC B License", specialty: "Youth Foundations & Ball Mastery", created_at: now },
    { id: 3, name: "Coach Vigneshwaran R", email: "vignesh.r@pitchside.in", phone: "+91 98401 44103", certification: "AIFF D / Fitness Level 1", specialty: "Speed, Agility & Defense", created_at: now },
    { id: 4, name: "Coach Pradeep Kumar", email: "pradeep.k@pitchside.in", phone: "+91 98401 44104", certification: "AFC GK Level 2", specialty: "Goalkeeping & Distribution", created_at: now },
  ];

  const batches: Batch[] = [
    { id: 1, name: "Little Kickers Foundation", age_group: "U-8", min_age: 5, max_age: 8, schedule_days: "Tue, Thu, Sat", time_slot: "4:30 PM - 5:30 PM", field_location: "Chennai — Turf A (Adyar)", capacity: 14, monthly_fee: 2000, coach_id: 2, status: "Open", created_at: now },
    { id: 2, name: "Junior Ball Mastery", age_group: "U-10", min_age: 8, max_age: 10, schedule_days: "Mon, Wed, Fri", time_slot: "4:30 PM - 5:45 PM", field_location: "Chennai — Turf B (Velachery)", capacity: 16, monthly_fee: 2500, coach_id: 2, status: "Open", created_at: now },
    { id: 3, name: "Development Squad", age_group: "U-12", min_age: 10, max_age: 12, schedule_days: "Mon, Wed, Fri", time_slot: "5:45 PM - 7:00 PM", field_location: "Chennai — Main Ground (OMR)", capacity: 18, monthly_fee: 3000, coach_id: 3, status: "Open", created_at: now },
    { id: 4, name: "Academy Competitive", age_group: "U-15", min_age: 13, max_age: 15, schedule_days: "Tue, Thu, Sat", time_slot: "5:30 PM - 7:15 PM", field_location: "Coimbatore — Arena Field 1", capacity: 20, monthly_fee: 3500, coach_id: 1, status: "Open", created_at: now },
    { id: 5, name: "Elite Showcase & GK", age_group: "U-18", min_age: 16, max_age: 18, schedule_days: "Tue, Thu, Sun", time_slot: "6:00 AM - 7:45 AM", field_location: "Chennai — Stadium Ground", capacity: 18, monthly_fee: 4000, coach_id: 4, status: "Open", created_at: now },
  ];

  const students: Student[] = [
    { id: 1, enrollment_code: "PSA-2026-1001", student_name: "Aarav Natarajan", date_of_birth: "2019-04-12", age: 7, gender: "Male", preferred_position: "Forward", skill_level: "Beginner", jersey_size: "YS", parent_name: "Suresh Natarajan", parent_email: "suresh.n@example.com", parent_phone: "+91 98402 88210", emergency_contact: "Lakshmi N - +91 98402 88211", medical_notes: "Mild peanut allergy", batch_id: 1, enrollment_status: "Approved", payment_status: "Paid", fee_amount: 2000, amount_paid: 2000, payment_method: "UPI / GPay / PhonePe", payment_reference: "UPI-884120", paid_at: today, enrolled_at: now },
    { id: 2, enrollment_code: "PSA-2026-1002", student_name: "Diya Subramanian", date_of_birth: "2017-08-24", age: 9, gender: "Female", preferred_position: "Midfielder", skill_level: "Intermediate", jersey_size: "YM", parent_name: "Ramesh Subramanian", parent_email: "ramesh.sub@example.com", parent_phone: "+91 98403 91400", emergency_contact: "Priya S - +91 98403 91401", medical_notes: "None", batch_id: 2, enrollment_status: "Approved", payment_status: "Paid", fee_amount: 2500, amount_paid: 2500, payment_method: "UPI / GPay / PhonePe", payment_reference: "UPI-884155", paid_at: today, enrolled_at: now },
    { id: 3, enrollment_code: "PSA-2026-1003", student_name: "Rohan Balaji", date_of_birth: "2015-02-10", age: 11, gender: "Male", preferred_position: "Defender", skill_level: "Intermediate", jersey_size: "YL", parent_name: "Balaji Venkatesh", parent_email: "balaji.v@example.com", parent_phone: "+91 98410 11900", emergency_contact: "Kavitha B - +91 98410 11901", medical_notes: "Carries asthma inhaler", batch_id: 3, enrollment_status: "Approved", payment_status: "Partial", fee_amount: 3000, amount_paid: 1500, payment_method: "Cash", payment_reference: "RCP-2026-03", paid_at: today, enrolled_at: now },
    { id: 4, enrollment_code: "PSA-2026-1004", student_name: "Meera Rajendran", date_of_birth: "2012-11-03", age: 14, gender: "Female", preferred_position: "Midfielder", skill_level: "Advanced", jersey_size: "S", parent_name: "Rajendran M", parent_email: "rajendran.m@example.com", parent_phone: "+91 99401 22140", emergency_contact: "Deepa R - +91 99401 22141", medical_notes: "None", batch_id: 4, enrollment_status: "Approved", payment_status: "Paid", fee_amount: 3500, amount_paid: 3500, payment_method: "Card", payment_reference: "TXN-884201", paid_at: today, enrolled_at: now },
    { id: 5, enrollment_code: "PSA-2026-1005", student_name: "Pranav Selvam", date_of_birth: "2012-06-19", age: 14, gender: "Male", preferred_position: "Goalkeeper", skill_level: "Advanced", jersey_size: "M", parent_name: "Selvamani K", parent_email: "selvam.k@example.com", parent_phone: "+91 97890 33410", emergency_contact: "Revathi S - +91 97890 33411", medical_notes: "None", batch_id: 4, enrollment_status: "Pending", payment_status: "Pending", fee_amount: 3500, amount_paid: 0, payment_method: "", payment_reference: "", paid_at: "", enrolled_at: now },
    { id: 6, enrollment_code: "PSA-2026-1006", student_name: "Harish Murugan", date_of_birth: "2015-09-14", age: 11, gender: "Male", preferred_position: "Forward", skill_level: "Beginner", jersey_size: "YM", parent_name: "Murugan P", parent_email: "murugan.p@example.com", parent_phone: "+91 98422 44900", emergency_contact: "Sangeetha M - +91 98422 44901", medical_notes: "None", batch_id: 3, enrollment_status: "Pending", payment_status: "Pending", fee_amount: 3000, amount_paid: 0, payment_method: "", payment_reference: "", paid_at: "", enrolled_at: now },
    { id: 7, enrollment_code: "PSA-2026-1007", student_name: "Nithya Chandrasekar", date_of_birth: "2009-03-28", age: 17, gender: "Female", preferred_position: "Goalkeeper", skill_level: "Advanced", jersey_size: "M", parent_name: "Chandrasekar V", parent_email: "chandra.v@example.com", parent_phone: "+91 98405 66100", emergency_contact: "Gayathri C - +91 98405 66101", medical_notes: "Previous right ankle sprain (cleared)", batch_id: 5, enrollment_status: "Approved", payment_status: "Paid", fee_amount: 4000, amount_paid: 4000, payment_method: "UPI / GPay / PhonePe", payment_reference: "UPI-884290", paid_at: today, enrolled_at: now },
    { id: 8, enrollment_code: "PSA-2026-1008", student_name: "Siddharth Aravind", date_of_birth: "2017-01-15", age: 9, gender: "Male", preferred_position: "Undecided", skill_level: "Beginner", jersey_size: "YS", parent_name: "Aravind Krishnan", parent_email: "aravind.k@example.com", parent_phone: "+91 98409 77200", emergency_contact: "Nandhini A - +91 98409 77201", medical_notes: "None", batch_id: 2, enrollment_status: "Waitlisted", payment_status: "Pending", fee_amount: 2500, amount_paid: 0, payment_method: "", payment_reference: "", paid_at: "", enrolled_at: now },
  ];

  const attendance: LocalAttendanceRow[] = [
    { batch_id: 1, student_id: 1, session_date: today, status: "Present", notes: "Great enthusiasm in dribbling drills", recorded_at: now },
    { batch_id: 2, student_id: 2, session_date: today, status: "Present", notes: "Strong passing accuracy", recorded_at: now },
    { batch_id: 3, student_id: 3, session_date: today, status: "Late", notes: "Arrived 10 mins late", recorded_at: now },
    { batch_id: 4, student_id: 4, session_date: today, status: "Present", notes: "Led warm-up", recorded_at: now },
    { batch_id: 5, student_id: 7, session_date: today, status: "Present", notes: "Sharp shot-stopping session", recorded_at: now },
  ];

  return { coaches, batches, students, attendance, session_cancellations: [] };
}

function readStore(): LocalStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalStore;
    }
  } catch {
    // ignore storage read errors
  }
  const seeded = createSeedStore();
  writeStore(seeded);
  return seeded;
}

function writeStore(store: LocalStore) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage write errors
  }
}

async function tryServerJson<T>(
  input: string,
  init?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; serverError?: string }> {
  try {
    const res = await fetch(input, { cache: "no-store", ...init });
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return { ok: false };
    }
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, serverError: data?.error || "Request failed" };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false };
  }
}

function enrichBatches(store: LocalStore): Batch[] {
  return [...store.batches]
    .sort((a, b) => a.min_age - b.min_age || a.id - b.id)
    .map((b) => ({
      ...b,
      coach_name: store.coaches.find((c) => c.id === b.coach_id)?.name ?? null,
      enrolled_count: store.students.filter(
        (s) => s.batch_id === b.id && (s.enrollment_status === "Approved" || s.enrollment_status === "Pending")
      ).length,
      waitlisted_count: store.students.filter(
        (s) => s.batch_id === b.id && s.enrollment_status === "Waitlisted"
      ).length,
    }));
}

function enrichStudents(store: LocalStore): Student[] {
  return [...store.students]
    .sort((a, b) => b.id - a.id)
    .map((s) => {
      const batch = store.batches.find((b) => b.id === s.batch_id);
      return {
        ...s,
        batch_name: batch?.name ?? null,
        age_group: batch?.age_group ?? null,
      };
    });
}

export async function apiGetDashboard(): Promise<DashboardSummary> {
  const remote = await tryServerJson<DashboardSummary>("/api/dashboard");
  if (remote.ok) return remote.data;

  const store = readStore();
  const totalStudents = store.students.length;
  const approvedStudents = store.students.filter((s) => s.enrollment_status === "Approved").length;
  const pendingStudents = store.students.filter((s) => s.enrollment_status === "Pending").length;
  const waitlistedStudents = store.students.filter((s) => s.enrollment_status === "Waitlisted").length;
  const activeBatches = store.batches.filter((b) => b.status !== "Closed").length;
  const totalCoaches = store.coaches.length;
  const totalRevenue = store.students.reduce((sum, s) => sum + Number(s.amount_paid || 0), 0);
  const pendingFees = store.students
    .filter((s) => s.enrollment_status === "Approved" || s.enrollment_status === "Pending")
    .reduce((sum, s) => sum + Math.max(0, Number(s.fee_amount || 0) - Number(s.amount_paid || 0)), 0);
  const totalAtt = store.attendance.length;
  const attended = store.attendance.filter((a) => a.status === "Present" || a.status === "Late").length;

  return {
    totalStudents,
    approvedStudents,
    pendingStudents,
    waitlistedStudents,
    activeBatches,
    totalCoaches,
    totalRevenue,
    pendingFees,
    attendanceRate: totalAtt > 0 ? Math.round((attended / totalAtt) * 100) : 0,
  };
}

export async function apiGetBatches(): Promise<Batch[]> {
  const remote = await tryServerJson<{ batches: Batch[] }>("/api/batches");
  if (remote.ok) return remote.data.batches ?? [];
  return enrichBatches(readStore());
}

export async function apiCreateBatch(payload: Record<string, unknown>): Promise<Batch> {
  const remote = await tryServerJson<{ batch: Batch }>("/api/batches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (remote.ok) return remote.data.batch;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  const nextId = Math.max(0, ...store.batches.map((b) => b.id)) + 1;
  const created: Batch = {
    id: nextId,
    name: String(payload.name || "").trim(),
    age_group: String(payload.age_group || "").trim(),
    min_age: Number(payload.min_age) || 6,
    max_age: Number(payload.max_age) || 18,
    schedule_days: String(payload.schedule_days || "").trim(),
    time_slot: String(payload.time_slot || "").trim(),
    field_location: String(payload.field_location || "").trim(),
    capacity: Math.max(1, Number(payload.capacity) || 16),
    monthly_fee: Math.max(0, Number(payload.monthly_fee) || 2500),
    coach_id: payload.coach_id ? Number(payload.coach_id) : null,
    status: (payload.status as Batch["status"]) || "Open",
    created_at: new Date().toISOString(),
  };
  store.batches.push(created);
  writeStore(store);
  return enrichBatches(store).find((b) => b.id === nextId)!;
}

export async function apiUpdateBatch(batchId: number, payload: Record<string, unknown>): Promise<void> {
  const remote = await tryServerJson(`/api/batches/${batchId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (remote.ok) return;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  store.batches = store.batches.map((b) =>
    b.id === batchId
      ? {
          ...b,
          ...payload,
          coach_id:
            payload.coach_id !== undefined
              ? payload.coach_id
                ? Number(payload.coach_id)
                : null
              : b.coach_id,
        }
      : b
  );
  writeStore(store);
}

export async function apiDeleteBatch(batchId: number): Promise<void> {
  const remote = await tryServerJson(`/api/batches/${batchId}`, { method: "DELETE" });
  if (remote.ok) return;

  const store = readStore();
  store.batches = store.batches.filter((b) => b.id !== batchId);
  store.students = store.students.map((s) => (s.batch_id === batchId ? { ...s, batch_id: null } : s));
  store.attendance = store.attendance.filter((a) => a.batch_id !== batchId);
  writeStore(store);
}

export async function apiGetCoaches(): Promise<Coach[]> {
  const remote = await tryServerJson<{ coaches: Coach[] }>("/api/coaches");
  if (remote.ok) return remote.data.coaches ?? [];

  const store = readStore();
  return [...store.coaches]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => ({
      ...c,
      batch_count: store.batches.filter((b) => b.coach_id === c.id).length,
    }));
}

export async function apiCreateCoach(payload: Record<string, unknown>): Promise<Coach> {
  const remote = await tryServerJson<{ coach: Coach }>("/api/coaches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (remote.ok) return remote.data.coach;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  const nextId = Math.max(0, ...store.coaches.map((c) => c.id)) + 1;
  const created: Coach = {
    id: nextId,
    name: String(payload.name || "").trim(),
    email: String(payload.email || "").trim(),
    phone: String(payload.phone || "").trim(),
    certification: String(payload.certification || "AIFF Grassroots").trim(),
    specialty: String(payload.specialty || "General Youth Coaching").trim(),
    batch_count: 0,
    created_at: new Date().toISOString(),
  };
  store.coaches.push(created);
  writeStore(store);
  return created;
}

export async function apiDeleteCoach(coachId: number): Promise<void> {
  const remote = await tryServerJson(`/api/coaches/${coachId}`, { method: "DELETE" });
  if (remote.ok) return;

  const store = readStore();
  store.coaches = store.coaches.filter((c) => c.id !== coachId);
  store.batches = store.batches.map((b) => (b.coach_id === coachId ? { ...b, coach_id: null } : b));
  writeStore(store);
}

export async function apiGetStudents(): Promise<Student[]> {
  const remote = await tryServerJson<{ students: Student[] }>("/api/students");
  if (remote.ok) return remote.data.students ?? [];
  return enrichStudents(readStore());
}

export async function apiCreateStudent(
  payload: Record<string, unknown>
): Promise<{ student: Student; waitlisted: boolean }> {
  const remote = await tryServerJson<{ student: Student; waitlisted: boolean }>("/api/students", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (remote.ok) return remote.data;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  const batchId = Number(payload.batch_id);
  const batch = store.batches.find((b) => b.id === batchId);
  if (!batch) throw new Error("Selected batch was not found.");
  if (batch.status === "Closed") throw new Error("This batch is currently closed for enrollment.");

  const enrolledCount = store.students.filter(
    (s) => s.batch_id === batch.id && (s.enrollment_status === "Approved" || s.enrollment_status === "Pending")
  ).length;
  const isFull = enrolledCount >= batch.capacity || batch.status === "Full";
  const nextId = Math.max(0, ...store.students.map((s) => s.id)) + 1;
  const year = new Date().getFullYear();

  const created: Student = {
    id: nextId,
    enrollment_code: `PSA-${year}-${1000 + nextId}`,
    student_name: String(payload.student_name || "").trim(),
    date_of_birth: String(payload.date_of_birth || ""),
    age: calcAge(String(payload.date_of_birth || "")),
    gender: String(payload.gender || "Not specified"),
    preferred_position: String(payload.preferred_position || "Undecided"),
    skill_level: String(payload.skill_level || "Beginner"),
    jersey_size: String(payload.jersey_size || "YM"),
    parent_name: String(payload.parent_name || "").trim(),
    parent_email: String(payload.parent_email || "").trim(),
    parent_phone: String(payload.parent_phone || "").trim(),
    emergency_contact: String(payload.emergency_contact || payload.parent_phone || "").trim(),
    medical_notes: String(payload.medical_notes || "").trim(),
    batch_id: batch.id,
    batch_name: batch.name,
    age_group: batch.age_group,
    enrollment_status: isFull ? "Waitlisted" : "Pending",
    payment_status: "Pending",
    fee_amount: batch.monthly_fee,
    amount_paid: 0,
    payment_method: "",
    payment_reference: "",
    paid_at: "",
    enrolled_at: new Date().toISOString(),
  };

  store.students.push(created);
  writeStore(store);
  return { student: created, waitlisted: isFull };
}

export async function apiUpdateStudent(studentId: number, payload: Record<string, unknown>): Promise<void> {
  const remote = await tryServerJson(`/api/students/${studentId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (remote.ok) return;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  store.students = store.students.map((s) => {
    if (s.id !== studentId) return s;

    let feeAmount = s.fee_amount;
    let nextBatchId = s.batch_id;
    if (payload.batch_id !== undefined) {
      nextBatchId = payload.batch_id ? Number(payload.batch_id) : null;
      const b = store.batches.find((item) => item.id === nextBatchId);
      if (b && payload.fee_amount === undefined) feeAmount = b.monthly_fee;
    }
    if (payload.fee_amount !== undefined) feeAmount = Number(payload.fee_amount);

    const amountPaid =
      payload.amount_paid !== undefined ? Number(payload.amount_paid) : s.amount_paid;

    let paymentStatus: PaymentStatus = (payload.payment_status as PaymentStatus) ?? s.payment_status;
    if (payload.amount_paid !== undefined && payload.payment_status === undefined) {
      if (amountPaid <= 0) paymentStatus = "Pending";
      else if (amountPaid >= feeAmount) paymentStatus = "Paid";
      else paymentStatus = "Partial";
    }

    return {
      ...s,
      batch_id: nextBatchId,
      enrollment_status: (payload.enrollment_status as EnrollmentStatus) ?? s.enrollment_status,
      payment_status: paymentStatus,
      fee_amount: feeAmount,
      amount_paid: amountPaid,
      payment_method:
        payload.payment_method !== undefined ? String(payload.payment_method) : s.payment_method,
      payment_reference:
        payload.payment_reference !== undefined
          ? String(payload.payment_reference)
          : s.payment_reference,
      paid_at:
        payload.paid_at !== undefined
          ? String(payload.paid_at)
          : paymentStatus === "Paid" && !s.paid_at
          ? getToday()
          : s.paid_at,
      medical_notes:
        payload.medical_notes !== undefined ? String(payload.medical_notes) : s.medical_notes,
    };
  });
  writeStore(store);
}

export async function apiDeleteStudent(studentId: number): Promise<void> {
  const remote = await tryServerJson(`/api/students/${studentId}`, { method: "DELETE" });
  if (remote.ok) return;

  const store = readStore();
  store.students = store.students.filter((s) => s.id !== studentId);
  store.attendance = store.attendance.filter((a) => a.student_id !== studentId);
  writeStore(store);
}

export interface AttendanceRosterItem {
  student_id: number;
  student_name: string;
  enrollment_code: string;
  preferred_position: string;
  medical_notes: string;
  status: AttendanceStatus;
  notes: string;
  is_recorded: number;
}

export interface RecentSessionSummary {
  session_date: string;
  total: number;
  present: number;
  late: number;
  absent: number;
}

export async function apiGetAttendance(
  batchId: number,
  date: string
): Promise<{ roster: AttendanceRosterItem[]; recentSessions: RecentSessionSummary[] }> {
  const remote = await tryServerJson<{
    roster: AttendanceRosterItem[];
    recentSessions: RecentSessionSummary[];
  }>(`/api/attendance?batchId=${encodeURIComponent(batchId)}&date=${encodeURIComponent(date)}`);
  if (remote.ok) {
    return {
      roster: remote.data.roster ?? [],
      recentSessions: remote.data.recentSessions ?? [],
    };
  }

  const store = readStore();
  const approved = store.students
    .filter((s) => s.batch_id === batchId && s.enrollment_status === "Approved")
    .sort((a, b) => a.student_name.localeCompare(b.student_name));

  const roster: AttendanceRosterItem[] = approved.map((s) => {
    const rec = store.attendance.find(
      (a) => a.batch_id === batchId && a.student_id === s.id && a.session_date === date
    );
    return {
      student_id: s.id,
      student_name: s.student_name,
      enrollment_code: s.enrollment_code,
      preferred_position: s.preferred_position,
      medical_notes: s.medical_notes,
      status: rec?.status ?? "Present",
      notes: rec?.notes ?? "",
      is_recorded: rec ? 1 : 0,
    };
  });

  const byDate = new Map<string, RecentSessionSummary>();
  for (const a of store.attendance.filter((item) => item.batch_id === batchId)) {
    const entry = byDate.get(a.session_date) ?? {
      session_date: a.session_date,
      total: 0,
      present: 0,
      late: 0,
      absent: 0,
    };
    entry.total += 1;
    if (a.status === "Present") entry.present += 1;
    if (a.status === "Late") entry.late += 1;
    if (a.status === "Absent") entry.absent += 1;
    byDate.set(a.session_date, entry);
  }

  const recentSessions = Array.from(byDate.values())
    .sort((a, b) => b.session_date.localeCompare(a.session_date))
    .slice(0, 8);

  return { roster, recentSessions };
}

export async function apiSaveAttendance(
  batchId: number,
  date: string,
  records: Array<{ student_id: number; status: AttendanceStatus; notes?: string }>
): Promise<void> {
  const remote = await tryServerJson("/api/attendance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ batchId, date, records }),
  });
  if (remote.ok) return;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  const now = new Date().toISOString();
  for (const rec of records) {
    const idx = store.attendance.findIndex(
      (a) => a.batch_id === batchId && a.student_id === rec.student_id && a.session_date === date
    );
    const row: LocalAttendanceRow = {
      batch_id: batchId,
      student_id: rec.student_id,
      session_date: date,
      status: rec.status,
      notes: rec.notes ?? "",
      recorded_at: now,
    };
    if (idx >= 0) store.attendance[idx] = row;
    else store.attendance.push(row);
  }
  writeStore(store);
}

export async function apiGetSessionCancellations(): Promise<SessionCancellation[]> {
  const remote = await tryServerJson<{ cancellations: SessionCancellation[] }>(
    "/api/sessions/cancellations"
  );
  if (remote.ok) return remote.data.cancellations ?? [];
  const store = readStore();
  return store.session_cancellations ?? [];
}

function syncLocalSessions(store: LocalStore, daysAhead = 28): number {
  const list = store.coaching_sessions ?? [];
  const existing = new Set(list.map((s) => `${s.batch_id}::${s.session_date}`));
  const cancelMap = new Map(
    (store.session_cancellations ?? []).map((c) => [`${c.batch_id}::${c.session_date}`, c])
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let added = 0;

  for (const batch of store.batches.filter((b) => b.status !== "Closed")) {
    const days = parseScheduleDays(batch.schedule_days);
    for (let offset = 0; offset < daysAhead; offset++) {
      const current = new Date(today);
      current.setDate(today.getDate() + offset);
      if (!days.has(current.getDay())) continue;
      const isoDate = toIsoDate(current);
      const key = `${batch.id}::${isoDate}`;
      if (existing.has(key)) continue;

      const legacyCancel = cancelMap.get(key);
      list.push({
        batch_id: batch.id,
        session_date: isoDate,
        time_slot: batch.time_slot,
        field_location: batch.field_location,
        coach_id: batch.coach_id,
        status: legacyCancel ? "Cancelled" : "Scheduled",
        cancel_reason: legacyCancel?.cancel_reason ?? "",
        cancelled_at: legacyCancel?.cancelled_at ?? "",
      });
      existing.add(key);
      added++;
    }
  }

  store.coaching_sessions = list;
  return added;
}

export async function apiGetSessions(): Promise<UpcomingSession[]> {
  const remote = await tryServerJson<{ sessions: UpcomingSession[] }>("/api/sessions");
  if (remote.ok) return remote.data.sessions ?? [];

  const store = readStore();
  const added = syncLocalSessions(store, 28);
  if (added > 0) writeStore(store);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startIso = toIsoDate(today);
  const endDate = new Date(today);
  endDate.setDate(today.getDate() + 27);
  const endIso = toIsoDate(endDate);

  const batchMap = new Map(store.batches.map((b) => [b.id, b]));
  const coachMap = new Map(store.coaches.map((c) => [c.id, c.name]));

  return (store.coaching_sessions ?? [])
    .filter((s) => s.session_date >= startIso && s.session_date <= endIso && batchMap.has(s.batch_id))
    .sort(
      (a, b) =>
        a.session_date.localeCompare(b.session_date) ||
        a.time_slot.localeCompare(b.time_slot)
    )
    .map((s) => {
      const batch = batchMap.get(s.batch_id)!;
      const coachId = s.coach_id ?? batch.coach_id;
      return {
        key: `${s.batch_id}::${s.session_date}`,
        batch_id: s.batch_id,
        batch_name: batch.name,
        age_group: batch.age_group,
        coach_name: coachId ? coachMap.get(coachId) ?? null : null,
        field_location: s.field_location || batch.field_location,
        time_slot: s.time_slot || batch.time_slot,
        session_date: s.session_date,
        day_name: getDayName(s.session_date),
        week_number: getWeekNumberFromToday(s.session_date),
        status: s.status,
        cancel_reason: s.cancel_reason || undefined,
        cancelled_at: s.cancelled_at || undefined,
      };
    });
}

export async function apiSyncSessions(): Promise<{ added: number }> {
  const remote = await tryServerJson<{ added: number }>("/api/sessions/sync", {
    method: "POST",
  });
  if (remote.ok) return remote.data;

  const store = readStore();
  const added = syncLocalSessions(store, 28);
  writeStore(store);
  return { added };
}

export async function apiCreateSession(payload: {
  batch_id: number;
  session_date: string;
  time_slot?: string;
  field_location?: string;
}): Promise<void> {
  const remote = await tryServerJson("/api/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (remote.ok) return;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  const batch = store.batches.find((b) => b.id === payload.batch_id);
  if (!batch) throw new Error("Batch not found.");
  const list = store.coaching_sessions ?? [];
  const idx = list.findIndex(
    (s) => s.batch_id === payload.batch_id && s.session_date === payload.session_date
  );
  const entry: LocalCoachingSession = {
    batch_id: batch.id,
    session_date: payload.session_date,
    time_slot: payload.time_slot || batch.time_slot,
    field_location: payload.field_location || batch.field_location,
    coach_id: batch.coach_id,
    status: "Scheduled",
    cancel_reason: "",
    cancelled_at: "",
  };
  if (idx >= 0) list[idx] = entry;
  else list.push(entry);
  store.coaching_sessions = list;
  writeStore(store);
}

export async function apiCancelSession(
  batchId: number,
  sessionDate: string,
  cancelReason: string
): Promise<void> {
  const remote = await tryServerJson("/api/sessions/cancel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      batch_id: batchId,
      session_date: sessionDate,
      cancel_reason: cancelReason,
    }),
  });
  if (remote.ok) return;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  syncLocalSessions(store, 28);
  const now = new Date().toISOString();
  store.coaching_sessions = (store.coaching_sessions ?? []).map((s) =>
    s.batch_id === batchId && s.session_date === sessionDate
      ? { ...s, status: "Cancelled", cancel_reason: cancelReason.trim(), cancelled_at: now }
      : s
  );
  writeStore(store);
}

export async function apiRestoreSession(
  batchId: number,
  sessionDate: string
): Promise<void> {
  const remote = await tryServerJson("/api/sessions/restore", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ batch_id: batchId, session_date: sessionDate }),
  });
  if (remote.ok) return;
  if (remote.serverError) throw new Error(remote.serverError);

  const store = readStore();
  store.coaching_sessions = (store.coaching_sessions ?? []).map((s) =>
    s.batch_id === batchId && s.session_date === sessionDate
      ? { ...s, status: "Scheduled", cancel_reason: "", cancelled_at: "" }
      : s
  );
  store.session_cancellations = (store.session_cancellations ?? []).filter(
    (c) => !(c.batch_id === batchId && c.session_date === sessionDate)
  );
  writeStore(store);
}
