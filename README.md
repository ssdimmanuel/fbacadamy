# PitchSide Football Academy — Enrollment & Coaching Management App

A full-stack **React + Vite + TypeScript + Tailwind CSS + local SQLite (`node:sqlite`)** web application for enrolling students into football coaching batches and managing academy operations.

## Features

- **Public Student Enrollment Portal (`/`)**:
  - Live coaching batch cards with age groups (U-8 to U-18), schedules, assigned coaches, fees, and remaining spots.
  - Complete enrollment form with player info, automatic age calculation, preferred position, skill level, jersey size, parent/guardian contact, emergency contact, and medical notes.
  - Automatic waitlist placement when a batch reaches capacity and instant confirmation with a unique enrollment code (`PSA-YYYY-XXXX`).
- **Admin & Coach Portal (`/admin`)**:
  - **KPI Overview**: Total enrollments, approved/pending/waitlisted counts, active batches, collected & pending fees, and attendance rate.
  - **Enrollments Management**: Search & filter by batch/status, approve/waitlist/reject applications, reassign batches, inspect medical notes, and delete records.
  - **Batch & Schedule Management**: Create new batches, monitor capacity bars, toggle Open/Full/Closed status, and assign coaches.
  - **Fee & Payment Tracking**: Record full or partial payments (Card, UPI/Bank Transfer, Cash, Cheque) with transaction references and printable receipts.
  - **Attendance & Coaching Staff**: Mark daily pitch attendance (`Present`, `Late`, `Absent`, `Excused`) with session notes and medical alerts, view recent session history, and add/remove coaches.

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) for the student enrollment portal, or [http://localhost:5173/admin](http://localhost:5173/admin) for the admin & coach dashboard.

The local SQLite database is automatically created and pre-seeded at `data/academy.db` on first run and served directly through Vite's `/api` middleware (`server/api.ts`).
