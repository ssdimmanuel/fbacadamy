import { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  Plus,
  Save,
  Trash2,
  UserPlus,
} from "lucide-react";
import type { AttendanceStatus, Batch, Coach } from "@/lib/types";

interface RosterRow {
  student_id: number;
  student_name: string;
  enrollment_code: string;
  preferred_position: string;
  medical_notes: string;
  status: AttendanceStatus;
  notes: string;
  is_recorded: number;
}

interface RecentSession {
  session_date: string;
  total: number;
  present: number;
  late: number;
  absent: number;
}

interface AttendanceCoachesTabProps {
  batches: Batch[];
  coaches: Coach[];
  onRefresh: () => Promise<void>;
}

const statuses: AttendanceStatus[] = ["Present", "Late", "Absent", "Excused"];

const statusButtonStyles: Record<AttendanceStatus, string> = {
  Present: "bg-emerald-600 text-white",
  Late: "bg-amber-500 text-white",
  Absent: "bg-rose-600 text-white",
  Excused: "bg-sky-600 text-white",
};

export function AttendanceCoachesTab({
  batches,
  coaches,
  onRefresh,
}: AttendanceCoachesTabProps) {
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    batches[0] ? String(batches[0].id) : ""
  );
  const [sessionDate, setSessionDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [recentSessions, setRecentSessions] = useState<RecentSession[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const [showAddCoach, setShowAddCoach] = useState(false);
  const [coachForm, setCoachForm] = useState({
    name: "",
    email: "",
    phone: "",
    certification: "AIFF C / AFC B License",
    specialty: "Youth Development",
  });

  useEffect(() => {
    if (!selectedBatchId && batches[0]) {
      setSelectedBatchId(String(batches[0].id));
    }
  }, [batches, selectedBatchId]);

  async function loadAttendance(batchId: string, date: string) {
    if (!batchId) return;
    setLoadingRoster(true);
    try {
      const res = await fetch(
        `/api/attendance?batchId=${encodeURIComponent(batchId)}&date=${encodeURIComponent(date)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      setRoster(data.roster ?? []);
      setRecentSessions(data.recentSessions ?? []);
    } finally {
      setLoadingRoster(false);
    }
  }

  useEffect(() => {
    if (selectedBatchId) {
      loadAttendance(selectedBatchId, sessionDate);
    }
  }, [selectedBatchId, sessionDate]);

  async function handleSaveAttendance() {
    if (!selectedBatchId || roster.length === 0) return;
    setSavingAttendance(true);
    setSavedToast(false);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchId: Number(selectedBatchId),
          date: sessionDate,
          records: roster.map((r) => ({
            student_id: r.student_id,
            status: r.status,
            notes: r.notes,
          })),
        }),
      });
      if (res.ok) {
        setSavedToast(true);
        await loadAttendance(selectedBatchId, sessionDate);
        await onRefresh();
        setTimeout(() => setSavedToast(false), 3000);
      }
    } finally {
      setSavingAttendance(false);
    }
  }

  async function handleAddCoach(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/coaches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(coachForm),
    });
    if (res.ok) {
      setShowAddCoach(false);
      setCoachForm({
        name: "",
        email: "",
        phone: "",
        certification: "UEFA B License",
        specialty: "Youth Development",
      });
      await onRefresh();
    }
  }

  async function handleDeleteCoach(coach: Coach) {
    if (!confirm(`Remove ${coach.name} from coaching staff?`)) return;
    await fetch(`/api/coaches/${coach.id}`, { method: "DELETE" });
    await onRefresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Left 2 Columns: Daily Attendance Sheet */}
      <div className="space-y-4 lg:col-span-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Daily Pitch Attendance
                </h2>
                <p className="text-xs text-slate-500">
                  Mark attendance for approved players in each training batch.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                {batches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.age_group} — {b.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
              />
            </div>
          </div>

          {loadingRoster ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Loading batch roster...
            </p>
          ) : roster.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No approved students in this batch yet. Approve students in the Enrollments tab first.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {roster.map((row) => (
                <div
                  key={row.student_id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900">{row.student_name}</p>
                      <span className="font-mono text-[11px] text-slate-500">
                        {row.enrollment_code}
                      </span>
                      {row.medical_notes &&
                        row.medical_notes.toLowerCase() !== "none" && (
                          <span
                            title={row.medical_notes}
                            className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700"
                          >
                            <HeartPulse className="h-3 w-3" />
                            Medical Note
                          </span>
                        )}
                    </div>
                    <input
                      type="text"
                      placeholder="Session note (e.g., strong passing, arrived late)..."
                      value={row.notes}
                      onChange={(e) =>
                        setRoster((prev) =>
                          prev.map((item) =>
                            item.student_id === row.student_id
                              ? { ...item, notes: e.target.value }
                              : item
                          )
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 sm:w-72"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {statuses.map((st) => {
                      const active = row.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            setRoster((prev) =>
                              prev.map((item) =>
                                item.student_id === row.student_id
                                  ? { ...item, status: st }
                                  : item
                              )
                            )
                          }
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                            active
                              ? statusButtonStyles[st]
                              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  {savedToast && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Attendance saved for {sessionDate}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={savingAttendance}
                  onClick={handleSaveAttendance}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
                >
                  <Save className="h-4 w-4" />
                  {savingAttendance ? "Saving..." : "Save Session Attendance"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Recent Sessions History */}
        {recentSessions.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">
              Recent Recorded Sessions
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Present</th>
                    <th className="py-2 pr-4">Late</th>
                    <th className="py-2 pr-4">Absent</th>
                    <th className="py-2">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentSessions.map((s) => (
                    <tr key={s.session_date}>
                      <td className="py-2 pr-4 font-mono font-semibold text-slate-800">
                        {s.session_date}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-emerald-700">
                        {s.present}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-amber-600">
                        {s.late}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-rose-600">
                        {s.absent}
                      </td>
                      <td className="py-2 text-slate-600">{s.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Coaching Staff */}
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">Coaching Staff</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAddCoach((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Coach
            </button>
          </div>

          {showAddCoach && (
            <form
              onSubmit={handleAddCoach}
              className="mt-4 space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5"
            >
              <input
                required
                placeholder="Coach Name"
                value={coachForm.name}
                onChange={(e) => setCoachForm({ ...coachForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={coachForm.email}
                onChange={(e) => setCoachForm({ ...coachForm, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
              <input
                required
                placeholder="Phone"
                value={coachForm.phone}
                onChange={(e) => setCoachForm({ ...coachForm, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
              <input
                placeholder="Certification (e.g., UEFA B)"
                value={coachForm.certification}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, certification: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
              <input
                placeholder="Specialty"
                value={coachForm.specialty}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, specialty: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Save Coach
              </button>
            </form>
          )}

          <div className="mt-4 space-y-3">
            {coaches.map((coach) => (
              <div
                key={coach.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{coach.name}</p>
                    <p className="text-xs font-semibold text-emerald-700">
                      {coach.certification}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoach(coach)}
                    title="Remove Coach"
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-600">{coach.specialty}</p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{coach.phone}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">
                    {coach.batch_count ?? 0} batches
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
