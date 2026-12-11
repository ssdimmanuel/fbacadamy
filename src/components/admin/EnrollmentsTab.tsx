import { useMemo, useState } from "react";
import {
  Check,
  Clock,
  Eye,
  HeartPulse,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Batch, EnrollmentStatus, Student } from "@/lib/types";
import { formatINR } from "@/lib/format";

interface EnrollmentsTabProps {
  students: Student[];
  batches: Batch[];
  onRefresh: () => Promise<void>;
}

const statusStyles: Record<EnrollmentStatus, string> = {
  Approved: "bg-emerald-100 text-emerald-800",
  Pending: "bg-amber-100 text-amber-800",
  Waitlisted: "bg-sky-100 text-sky-800",
  Rejected: "bg-rose-100 text-rose-800",
};

const paymentStyles: Record<string, string> = {
  Paid: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  Partial: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  Pending: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};

export function EnrollmentsTab({
  students,
  batches,
  onRefresh,
}: EnrollmentsTabProps) {
  const [search, setSearch] = useState("");
  const [batchFilter, setBatchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (batchFilter !== "all" && String(s.batch_id) !== batchFilter) return false;
      if (statusFilter !== "all" && s.enrollment_status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          s.student_name.toLowerCase().includes(q) ||
          s.parent_name.toLowerCase().includes(q) ||
          s.enrollment_code.toLowerCase().includes(q) ||
          s.parent_email.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [students, batchFilter, statusFilter, search]);

  async function updateStatus(studentId: number, enrollment_status: EnrollmentStatus) {
    setBusyId(studentId);
    try {
      await fetch(`/api/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrollment_status }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function updateBatch(studentId: number, batchId: string) {
    setBusyId(studentId);
    try {
      await fetch(`/api/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batch_id: Number(batchId) }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteStudent(studentId: number, name: string) {
    if (!confirm(`Remove enrollment record for ${name}?`)) return;
    setBusyId(studentId);
    try {
      await fetch(`/api/students/${studentId}`, { method: "DELETE" });
      if (selectedStudent?.id === studentId) setSelectedStudent(null);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search player, parent, email, or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <select
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="all">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={String(b.id)}>
              {b.age_group} — {b.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="Pending">Pending Review</option>
          <option value="Approved">Approved</option>
          <option value="Waitlisted">Waitlisted</option>
          <option value="Rejected">Rejected</option>
        </select>

        <span className="ml-auto text-xs font-semibold text-slate-500">
          Showing {filtered.length} of {students.length} students
        </span>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">Parent / Contact</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Fee</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No student enrollments match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {student.student_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            <span className="font-mono">{student.enrollment_code}</span>{" "}
                            • Age {student.age} • {student.preferred_position}
                          </p>
                        </div>
                        {student.medical_notes &&
                          student.medical_notes.toLowerCase() !== "none" && (
                            <span
                              title={`Medical Note: ${student.medical_notes}`}
                              className="inline-flex items-center rounded-full bg-rose-50 p-1 text-rose-600"
                            >
                              <HeartPulse className="h-3.5 w-3.5" />
                            </span>
                          )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800">{student.parent_name}</p>
                      <p className="text-xs text-slate-500">{student.parent_phone}</p>
                    </td>

                    <td className="px-4 py-3.5">
                      <select
                        disabled={busyId === student.id}
                        value={student.batch_id ? String(student.batch_id) : ""}
                        onChange={(e) => updateBatch(student.id, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                      >
                        {batches.map((b) => (
                          <option key={b.id} value={String(b.id)}>
                            {b.age_group} — {b.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          statusStyles[student.enrollment_status]
                        }`}
                      >
                        {student.enrollment_status}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          paymentStyles[student.payment_status] || paymentStyles.Pending
                        }`}
                      >
                        {student.payment_status} ({formatINR(student.amount_paid)}/{formatINR(student.fee_amount)})
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        {student.enrollment_status !== "Approved" && (
                          <button
                            type="button"
                            disabled={busyId === student.id}
                            onClick={() => updateStatus(student.id, "Approved")}
                            title="Approve Enrollment"
                            className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        {student.enrollment_status !== "Waitlisted" && (
                          <button
                            type="button"
                            disabled={busyId === student.id}
                            onClick={() => updateStatus(student.id, "Waitlisted")}
                            title="Move to Waitlist"
                            className="rounded-lg bg-sky-50 p-1.5 text-sky-700 hover:bg-sky-100"
                          >
                            <Clock className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(student)}
                          title="View Details"
                          className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === student.id}
                          onClick={() => deleteStudent(student.id, student.student_name)}
                          title="Delete Record"
                          className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Detail Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-emerald-700">
                  {selectedStudent.enrollment_code}
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  {selectedStudent.student_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">DOB / Age</dt>
                <dd className="font-medium text-slate-900">
                  {selectedStudent.date_of_birth} ({selectedStudent.age} yrs)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Gender</dt>
                <dd className="font-medium text-slate-900">{selectedStudent.gender}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Position &amp; Level</dt>
                <dd className="font-medium text-slate-900">
                  {selectedStudent.preferred_position} ({selectedStudent.skill_level})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Jersey Size</dt>
                <dd className="font-medium text-slate-900">{selectedStudent.jersey_size}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Parent / Guardian</dt>
                <dd className="font-medium text-slate-900">{selectedStudent.parent_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Phone</dt>
                <dd className="font-medium text-slate-900">{selectedStudent.parent_phone}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Email</dt>
                <dd className="font-medium text-slate-900">{selectedStudent.parent_email}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Emergency Contact</dt>
                <dd className="font-medium text-slate-900">
                  {selectedStudent.emergency_contact || "Not provided"}
                </dd>
              </div>
              <div className="col-span-2 rounded-xl bg-rose-50/70 p-3 ring-1 ring-rose-100">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                  <HeartPulse className="h-3.5 w-3.5" />
                  Medical Notes
                </dt>
                <dd className="mt-1 text-sm text-slate-800">
                  {selectedStudent.medical_notes || "None reported"}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              {selectedStudent.enrollment_status !== "Rejected" && (
                <button
                  type="button"
                  onClick={async () => {
                    await updateStatus(selectedStudent.id, "Rejected");
                    setSelectedStudent(null);
                  }}
                  className="rounded-xl border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  Reject
                </button>
              )}
              {selectedStudent.enrollment_status !== "Approved" && (
                <button
                  type="button"
                  onClick={async () => {
                    await updateStatus(selectedStudent.id, "Approved");
                    setSelectedStudent(null);
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Approve Student
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
