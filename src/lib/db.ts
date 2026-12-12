import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseScheduleDays, toIsoDate } from "./sessions.ts";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "academy.db");

declare global {
  var __academyDb: DatabaseSync | undefined;
}

function initializeDatabase(db: DatabaseSync) {
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS coaches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      certification TEXT NOT NULL,
      specialty TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      age_group TEXT NOT NULL,
      min_age INTEGER NOT NULL,
      max_age INTEGER NOT NULL,
      schedule_days TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      field_location TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 18,
      monthly_fee REAL NOT NULL,
      coach_id INTEGER REFERENCES coaches(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enrollment_code TEXT UNIQUE NOT NULL,
      student_name TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      preferred_position TEXT NOT NULL,
      skill_level TEXT NOT NULL,
      jersey_size TEXT NOT NULL,
      parent_name TEXT NOT NULL,
      parent_email TEXT NOT NULL,
      parent_phone TEXT NOT NULL,
      emergency_contact TEXT NOT NULL,
      medical_notes TEXT DEFAULT '',
      batch_id INTEGER REFERENCES batches(id) ON DELETE SET NULL,
      enrollment_status TEXT NOT NULL DEFAULT 'Pending',
      payment_status TEXT NOT NULL DEFAULT 'Pending',
      fee_amount REAL NOT NULL DEFAULT 0,
      amount_paid REAL NOT NULL DEFAULT 0,
      payment_method TEXT DEFAULT '',
      payment_reference TEXT DEFAULT '',
      paid_at TEXT DEFAULT '',
      enrolled_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      session_date TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT DEFAULT '',
      recorded_at TEXT DEFAULT (datetime('now')),
      UNIQUE(batch_id, student_id, session_date)
    );

    CREATE TABLE IF NOT EXISTS session_cancellations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      session_date TEXT NOT NULL,
      cancel_reason TEXT NOT NULL,
      cancelled_at TEXT DEFAULT (datetime('now')),
      UNIQUE(batch_id, session_date)
    );

    CREATE TABLE IF NOT EXISTS coaching_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      session_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      field_location TEXT NOT NULL,
      coach_id INTEGER REFERENCES coaches(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'Scheduled',
      cancel_reason TEXT DEFAULT '',
      cancelled_at TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(batch_id, session_date)
    );
  `);

  const coachCount = db.prepare("SELECT COUNT(*) as count FROM coaches").get() as { count: number };
  if (coachCount.count === 0) {
    seedInitialData(db);
  }
  syncUpcomingSessions(db, 28);
}

export function syncUpcomingSessions(db: DatabaseSync, daysAhead = 28): number {
  const batches = db
    .prepare("SELECT id, schedule_days, time_slot, field_location, coach_id FROM batches WHERE status != 'Closed'")
    .all() as Array<{
      id: number;
      schedule_days: string;
      time_slot: string;
      field_location: string;
      coach_id: number | null;
    }>;

  const insertSession = db.prepare(`
    INSERT INTO coaching_sessions (batch_id, session_date, time_slot, field_location, coach_id, status)
    VALUES (?, ?, ?, ?, ?, 'Scheduled')
    ON CONFLICT(batch_id, session_date) DO NOTHING
  `);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let inserted = 0;

  for (const batch of batches) {
    const days = parseScheduleDays(batch.schedule_days);
    for (let offset = 0; offset < daysAhead; offset++) {
      const current = new Date(today);
      current.setDate(today.getDate() + offset);
      if (!days.has(current.getDay())) continue;
      const isoDate = toIsoDate(current);
      const res = insertSession.run(
        batch.id,
        isoDate,
        batch.time_slot,
        batch.field_location,
        batch.coach_id
      );
      inserted += Number(res.changes ?? 0);
    }
  }

  // Migrate any legacy session_cancellations into coaching_sessions
  db.exec(`
    UPDATE coaching_sessions
    SET status = 'Cancelled',
        cancel_reason = (
          SELECT sc.cancel_reason FROM session_cancellations sc
          WHERE sc.batch_id = coaching_sessions.batch_id
            AND sc.session_date = coaching_sessions.session_date
        ),
        cancelled_at = (
          SELECT sc.cancelled_at FROM session_cancellations sc
          WHERE sc.batch_id = coaching_sessions.batch_id
            AND sc.session_date = coaching_sessions.session_date
        )
    WHERE status = 'Scheduled'
      AND EXISTS (
        SELECT 1 FROM session_cancellations sc
        WHERE sc.batch_id = coaching_sessions.batch_id
          AND sc.session_date = coaching_sessions.session_date
      );
  `);

  return inserted;
}

function seedInitialData(db: DatabaseSync) {
  const insertCoach = db.prepare(`
    INSERT INTO coaches (name, email, phone, certification, specialty)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertCoach.run("Coach Karthik Sundaram", "karthik.s@pitchside.in", "+91 98401 44101", "AFC A License", "Tactical & Attacking Play");
  insertCoach.run("Coach Ananya Krishnan", "ananya.k@pitchside.in", "+91 98401 44102", "AIFF C / AFC B License", "Youth Foundations & Ball Mastery");
  insertCoach.run("Coach Vigneshwaran R", "vignesh.r@pitchside.in", "+91 98401 44103", "AIFF D / Fitness Level 1", "Speed, Agility & Defense");
  insertCoach.run("Coach Pradeep Kumar", "pradeep.k@pitchside.in", "+91 98401 44104", "AFC GK Level 2", "Goalkeeping & Distribution");

  const insertBatch = db.prepare(`
    INSERT INTO batches (name, age_group, min_age, max_age, schedule_days, time_slot, field_location, capacity, monthly_fee, coach_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertBatch.run("Little Kickers Foundation", "U-8", 5, 8, "Tue, Thu, Sat", "4:30 PM - 5:30 PM", "Chennai — Turf A (Adyar)", 14, 2000, 2, "Open");
  insertBatch.run("Junior Ball Mastery", "U-10", 8, 10, "Mon, Wed, Fri", "4:30 PM - 5:45 PM", "Chennai — Turf B (Velachery)", 16, 2500, 2, "Open");
  insertBatch.run("Development Squad", "U-12", 10, 12, "Mon, Wed, Fri", "5:45 PM - 7:00 PM", "Chennai — Main Ground (OMR)", 18, 3000, 3, "Open");
  insertBatch.run("Academy Competitive", "U-15", 13, 15, "Tue, Thu, Sat", "5:30 PM - 7:15 PM", "Coimbatore — Arena Field 1", 20, 3500, 1, "Open");
  insertBatch.run("Elite Showcase & GK", "U-18", 16, 18, "Tue, Thu, Sun", "6:00 AM - 7:45 AM", "Chennai — Stadium Ground", 18, 4000, 4, "Open");

  const insertStudent = db.prepare(`
    INSERT INTO students (
      enrollment_code, student_name, date_of_birth, age, gender,
      preferred_position, skill_level, jersey_size,
      parent_name, parent_email, parent_phone, emergency_contact, medical_notes,
      batch_id, enrollment_status, payment_status, fee_amount, amount_paid,
      payment_method, payment_reference, paid_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const today = new Date().toISOString().slice(0, 10);

  insertStudent.run(
    "PSA-2026-1001", "Aarav Natarajan", "2019-04-12", 7, "Male",
    "Forward", "Beginner", "YS",
    "Suresh Natarajan", "suresh.n@example.com", "+91 98402 88210", "Lakshmi N - +91 98402 88211", "Mild peanut allergy",
    1, "Approved", "Paid", 2000, 2000, "UPI / GPay / PhonePe", "UPI-884120", today
  );
  insertStudent.run(
    "PSA-2026-1002", "Diya Subramanian", "2017-08-24", 9, "Female",
    "Midfielder", "Intermediate", "YM",
    "Ramesh Subramanian", "ramesh.sub@example.com", "+91 98403 91400", "Priya S - +91 98403 91401", "None",
    2, "Approved", "Paid", 2500, 2500, "UPI / GPay / PhonePe", "UPI-884155", today
  );
  insertStudent.run(
    "PSA-2026-1003", "Rohan Balaji", "2015-02-10", 11, "Male",
    "Defender", "Intermediate", "YL",
    "Balaji Venkatesh", "balaji.v@example.com", "+91 98410 11900", "Kavitha B - +91 98410 11901", "Carries asthma inhaler",
    3, "Approved", "Partial", 3000, 1500, "Cash", "RCP-2026-03", today
  );
  insertStudent.run(
    "PSA-2026-1004", "Meera Rajendran", "2012-11-03", 14, "Female",
    "Midfielder", "Advanced", "S",
    "Rajendran M", "rajendran.m@example.com", "+91 99401 22140", "Deepa R - +91 99401 22141", "None",
    4, "Approved", "Paid", 3500, 3500, "Card", "TXN-884201", today
  );
  insertStudent.run(
    "PSA-2026-1005", "Pranav Selvam", "2012-06-19", 14, "Male",
    "Goalkeeper", "Advanced", "M",
    "Selvamani K", "selvam.k@example.com", "+91 97890 33410", "Revathi S - +91 97890 33411", "None",
    4, "Pending", "Pending", 3500, 0, "", "", ""
  );
  insertStudent.run(
    "PSA-2026-1006", "Harish Murugan", "2015-09-14", 11, "Male",
    "Forward", "Beginner", "YM",
    "Murugan P", "murugan.p@example.com", "+91 98422 44900", "Sangeetha M - +91 98422 44901", "None",
    3, "Pending", "Pending", 3000, 0, "", "", ""
  );
  insertStudent.run(
    "PSA-2026-1007", "Nithya Chandrasekar", "2009-03-28", 17, "Female",
    "Goalkeeper", "Advanced", "M",
    "Chandrasekar V", "chandra.v@example.com", "+91 98405 66100", "Gayathri C - +91 98405 66101", "Previous right ankle sprain (cleared)",
    5, "Approved", "Paid", 4000, 4000, "UPI / GPay / PhonePe", "UPI-884290", today
  );
  insertStudent.run(
    "PSA-2026-1008", "Siddharth Aravind", "2017-01-15", 9, "Male",
    "Undecided", "Beginner", "YS",
    "Aravind Krishnan", "aravind.k@example.com", "+91 98409 77200", "Nandhini A - +91 98409 77201", "None",
    2, "Waitlisted", "Pending", 2500, 0, "", "", ""
  );

  const insertAttendance = db.prepare(`
    INSERT INTO attendance (batch_id, student_id, session_date, status, notes)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertAttendance.run(1, 1, today, "Present", "Great enthusiasm in dribbling drills");
  insertAttendance.run(2, 2, today, "Present", "Strong passing accuracy");
  insertAttendance.run(3, 3, today, "Late", "Arrived 10 mins late");
  insertAttendance.run(4, 4, today, "Present", "Led warm-up");
  insertAttendance.run(5, 7, today, "Present", "Sharp shot-stopping session");
}

export function getDb(): DatabaseSync {
  if (!global.__academyDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initializeDatabase(db);
    global.__academyDb = db;
  }
  return global.__academyDb;
}

export function generateEnrollmentCode(db: DatabaseSync): string {
  const year = new Date().getFullYear();
  const row = db.prepare("SELECT MAX(id) as maxId FROM students").get() as { maxId: number | null };
  const nextNum = 1001 + (row.maxId ?? 0);
  return `PSA-${year}-${nextNum}`;
}

export function calculateAge(dob: string): number {
  const birthDate = new Date(dob);
  if (Number.isNaN(birthDate.getTime())) return 10;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return Math.max(3, age);
}
