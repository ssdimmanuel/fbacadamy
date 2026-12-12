import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  User,
  X,
} from "lucide-react";
import type { Batch, UpcomingSession } from "@/lib/types";
import {
  apiCancelSession,
  apiCreateSession,
  apiRestoreSession,
  apiSyncSessions,
} from "@/lib/api";

interface SessionsTabProps {
  batches: Batch[];
  sessions: UpcomingSession[];
  onRefresh: () => Promise<void>;
}

const QUICK_REASONS = [
  "Heavy rain / waterlogged ground",
  "Coach unavailable",
  "Ground maintenance",
  "Public holiday / festival",
  "Tournament / match day",
];

function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function SessionsTab({
  batches,
  sessions,
  onRefresh,
}: SessionsTabProps) {
  const [batchFilter, setBatchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "Scheduled" | "Cancelled">("all");
  const [cancellingSession, setCancellingSession] = useState<UpcomingSession | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newSession, setNewSession] = useState({
    batch_id: batches[0] ? String(batches[0].id) : "",
    session_date: new Date().toISOString().slice(0, 10),
    time_slot: "",
    field_location: "",
  });

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (batchFilter !== "all" && String(s.batch_id) !== batchFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      return true;
    });
  }, [sessions, batchFilter, statusFilter]);

  const counts = useMemo(() => {
    const total = sessions.length;
    const cancelled = sessions.filter((s) => s.status === "Cancelled").length;
    return { total, scheduled: total - cancelled, cancelled };
  }, [sessions]);

  const groupedByWeek = useMemo(() => {
    const groups = new Map<number, UpcomingSession[]>();
    for (const s of filteredSessions) {
      const list = groups.get(s.week_number) ?? [];
      list.push(s);
      groups.set(s.week_number, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredSessions]);

  function openCancelModal(session: UpcomingSession) {
    setCancellingSession(session);
    setCancelReason(session.cancel_reason || "");
  }

  async function handleConfirmCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!cancellingSession || !cancelReason.trim()) return;
    setSubmitting(true);
    try {
      await apiCancelSession(
        cancellingSession.batch_id,
        cancellingSession.session_date,
        cancelReason.trim()
      );
      setCancellingSession(null);
      setCancelReason("");
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRestore(session: UpcomingSession) {
    setBusyKey(session.key);
    try {
      await apiRestoreSession(session.batch_id, session.session_date);
      await onRefresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSyncFromSchedules() {
    setSyncing(true);
    try {
      await apiSyncSessions();
      await onRefresh();
    } finally {
      setSyncing(false);
    }
  }

  async function handleAddSession(e: React.FormEvent) {
    e.preventDefault();
    const batchId = Number(newSession.batch_id || batches[0]?.id);
    if (!batchId || !newSession.session_date) return;
    setSubmitting(true);
    try {
      await apiCreateSession({
        batch_id: batchId,
        session_date: newSession.session_date,
        time_slot: newSession.time_slot || undefined,
        field_location: newSession.field_location || undefined,
      });
      setShowAddModal(false);
      setNewSession({
        batch_id: batches[0] ? String(batches[0].id) : "",
        session_date: new Date().toISOString().slice(0, 10),
        time_slot: "",
        field_location: "",
      });
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Next 4 Weeks (28 Days)
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {counts.total} Sessions
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Scheduled
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">
            {counts.scheduled}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
            Cancelled
          </p>
          <p className="mt-1 text-2xl font-extrabold text-rose-900">
            {counts.cancelled}
          </p>
        </div>
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <CalendarClock className="h-4 w-4 text-emerald-600" />
          <span>Filter Sessions</span>
        </div>

        <select
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="all">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={String(b.id)}>
              {b.age_group} — {b.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          {(["all", "Scheduled", "Cancelled"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {st === "all" ? "All" : st}
            </button>
          ))}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncFromSchedules}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            Sync from Schedules
          </button>
          <button
            type="button"
            onClick={() => {
              setNewSession((prev) => ({
                ...prev,
                batch_id: prev.batch_id || (batches[0] ? String(batches[0].id) : ""),
              }));
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Session
          </button>
        </div>
      </div>

      {/* Sessions Grouped by Week */}
      {groupedByWeek.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No coaching sessions match the selected filters for the next 4 weeks.
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByWeek.map(([weekNum, weekSessions]) => (
            <div key={weekNum} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                  Week {weekNum}
                </h3>
                <span className="text-xs font-medium text-slate-500">
                  {weekSessions.length} session{weekSessions.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="space-y-2.5">
                {weekSessions.map((session) => {
                  const isCancelled = session.status === "Cancelled";
                  return (
                    <div
                      key={session.key}
                      className={`rounded-2xl border p-4 shadow-sm transition ${
                        isCancelled
                          ? "border-rose-200 bg-rose-50/40"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-start gap-3.5">
                          <div
                            className={`flex min-w-[92px] flex-col items-center justify-center rounded-xl px-3 py-2 text-center ${
                              isCancelled
                                ? "bg-rose-100 text-rose-800"
                                : "bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            <span className="text-[11px] font-bold uppercase tracking-wider">
                              {session.day_name}
                            </span>
                            <span className="text-xs font-extrabold">
                              {formatDisplayDate(session.session_date)}
                            </span>
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                                {session.age_group}
                              </span>
                              <h4
                                className={`text-sm font-bold ${
                                  isCancelled
                                    ? "text-slate-500 line-through"
                                    : "text-slate-900"
                                }`}
                              >
                                {session.batch_name}
                              </h4>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  isCancelled
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {isCancelled ? (
                                  <Ban className="h-3 w-3" />
                                ) : (
                                  <CheckCircle2 className="h-3 w-3" />
                                )}
                                {session.status}
                              </span>
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                                {session.time_slot}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                                {session.field_location}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3.5 w-3.5 text-emerald-600" />
                                {session.coach_name || "Unassigned Coach"}
                              </span>
                            </div>

                            {isCancelled && session.cancel_reason && (
                              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-rose-100/80 px-2.5 py-1 text-xs font-medium text-rose-800">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>
                                  <strong>Reason:</strong> {session.cancel_reason}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {isCancelled ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openCancelModal(session)}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Edit Reason
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === session.key}
                                onClick={() => handleRestore(session)}
                                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Restore
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openCancelModal(session)}
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Cancel Session
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Cancel Session Modal */}
      {cancellingSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Cancel Coaching Session
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {cancellingSession.age_group} — {cancellingSession.batch_name} •{" "}
                  {cancellingSession.day_name},{" "}
                  {formatDisplayDate(cancellingSession.session_date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancellingSession(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-600">
                  Quick-select reason
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setCancelReason(reason)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        cancelReason === reason
                          ? "bg-rose-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Cancellation Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter the reason for cancelling this session..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancellingSession(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Keep Session
              </button>
              <button
                type="submit"
                disabled={submitting || !cancelReason.trim()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Extra Session Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddSession}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Add Extra / Makeup Session
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Schedule an additional coaching session for any batch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Batch *
                </label>
                <select
                  required
                  value={newSession.batch_id}
                  onChange={(e) =>
                    setNewSession({ ...newSession, batch_id: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.age_group} — {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Session Date *
                </label>
                <input
                  type="date"
                  required
                  value={newSession.session_date}
                  onChange={(e) =>
                    setNewSession({ ...newSession, session_date: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Time Slot (Optional — defaults to batch time)
                </label>
                <input
                  type="text"
                  placeholder="e.g., 6:30 AM - 8:00 AM"
                  value={newSession.time_slot}
                  onChange={(e) =>
                    setNewSession({ ...newSession, time_slot: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Ground / Pitch (Optional — defaults to batch ground)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Chennai — Turf A (Adyar)"
                  value={newSession.field_location}
                  onChange={(e) =>
                    setNewSession({ ...newSession, field_location: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? "Adding..." : "Add Session"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
