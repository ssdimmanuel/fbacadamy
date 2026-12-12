export interface Coach {
  id: number;
  name: string;
  email: string;
  phone: string;
  certification: string;
  specialty: string;
  batch_count?: number;
  created_at: string;
}

export interface Batch {
  id: number;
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
  coach_name?: string | null;
  enrolled_count?: number;
  waitlisted_count?: number;
  status: "Open" | "Full" | "Closed";
  created_at: string;
}

export type EnrollmentStatus = "Pending" | "Approved" | "Waitlisted" | "Rejected";
export type PaymentStatus = "Pending" | "Partial" | "Paid";
export type AttendanceStatus = "Present" | "Absent" | "Late" | "Excused";

export interface Student {
  id: number;
  enrollment_code: string;
  student_name: string;
  date_of_birth: string;
  age: number;
  gender: string;
  preferred_position: string;
  skill_level: string;
  jersey_size: string;
  parent_name: string;
  parent_email: string;
  parent_phone: string;
  emergency_contact: string;
  medical_notes: string;
  batch_id: number | null;
  batch_name?: string | null;
  age_group?: string | null;
  enrollment_status: EnrollmentStatus;
  payment_status: PaymentStatus;
  fee_amount: number;
  amount_paid: number;
  payment_method: string;
  payment_reference: string;
  paid_at: string;
  enrolled_at: string;
}

export interface AttendanceRecord {
  id?: number;
  batch_id: number;
  student_id: number;
  student_name?: string;
  enrollment_code?: string;
  session_date: string;
  status: AttendanceStatus;
  notes: string;
  recorded_at?: string;
}

export interface SessionCancellation {
  id?: number;
  batch_id: number;
  session_date: string;
  cancel_reason: string;
  cancelled_at: string;
}

export interface UpcomingSession {
  key: string;
  batch_id: number;
  batch_name: string;
  age_group: string;
  coach_name: string | null;
  field_location: string;
  time_slot: string;
  session_date: string;
  day_name: string;
  week_number: number;
  status: "Scheduled" | "Cancelled";
  cancel_reason?: string;
  cancelled_at?: string;
}

export interface DashboardSummary {
  totalStudents: number;
  approvedStudents: number;
  pendingStudents: number;
  waitlistedStudents: number;
  activeBatches: number;
  totalCoaches: number;
  totalRevenue: number;
  pendingFees: number;
  attendanceRate: number;
}
