import { useState } from "react";
import { Calendar, Clock, MapPin, Plus, Trash2, Users } from "lucide-react";
import type { Batch, Coach } from "@/lib/types";
import { formatINR } from "@/lib/format";

interface BatchesTabProps {
  batches: Batch[];
  coaches: Coach[];
  onRefresh: () => Promise<void>;
}

export function BatchesTab({ batches, coaches, onRefresh }: BatchesTabProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    age_group: "U-14",
    min_age: 12,
    max_age: 14,
    schedule_days: "Mon, Wed, Fri",
    time_slot: "5:00 PM - 6:15 PM",
    field_location: "Chennai — Turf B (Velachery)",
    capacity: 18,
    monthly_fee: 3000,
    coach_id: "",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          coach_id: form.coach_id ? Number(form.coach_id) : null,
        }),
      });
      if (res.ok) {
        setShowCreate(false);
        setForm({
          name: "",
          age_group: "U-14",
          min_age: 12,
          max_age: 14,
          schedule_days: "Mon, Wed, Fri",
          time_slot: "5:00 PM - 6:15 PM",
          field_location: "Chennai — Turf B (Velachery)",
          capacity: 18,
          monthly_fee: 3000,
          coach_id: "",
        });
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function updateBatchField(batchId: number, payload: Record<string, unknown>) {
    await fetch(`/api/batches/${batchId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await onRefresh();
  }

  async function deleteBatch(batch: Batch) {
    if (!confirm(`Delete batch "${batch.name}"? Enrolled students will remain unassigned.`)) {
      return;
    }
    await fetch(`/api/batches/${batch.id}`, { method: "DELETE" });
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Training Batches &amp; Schedules
          </h2>
          <p className="text-sm text-slate-500">
            Manage age groups, capacity limits, training slots, and coach assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          New Coaching Batch
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5"
        >
          <h3 className="text-sm font-bold text-slate-900">Create New Batch</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              required
              placeholder="Batch Name (e.g., U-14 Strikers)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Age Group (e.g., U-14)"
              value={form.age_group}
              onChange={(e) => setForm({ ...form, age_group: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={4}
                max={20}
                placeholder="Min Age"
                value={form.min_age}
                onChange={(e) => setForm({ ...form, min_age: Number(e.target.value) })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                min={4}
                max={22}
                placeholder="Max Age"
                value={form.max_age}
                onChange={(e) => setForm({ ...form, max_age: Number(e.target.value) })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <input
              required
              placeholder="Schedule Days (Tue, Thu, Sat)"
              value={form.schedule_days}
              onChange={(e) => setForm({ ...form, schedule_days: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Time Slot (5:00 PM - 6:15 PM)"
              value={form.time_slot}
              onChange={(e) => setForm({ ...form, time_slot: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Field / Pitch Location"
              value={form.field_location}
              onChange={(e) => setForm({ ...form, field_location: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={1}
                placeholder="Capacity"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                min={0}
                placeholder="Fee (₹)"
                value={form.monthly_fee}
                onChange={(e) => setForm({ ...form, monthly_fee: Number(e.target.value) })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <select
              value={form.coach_id}
              onChange={(e) => setForm({ ...form, coach_id: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Assign Coach (Optional)</option>
              {coaches.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {saving ? "Creating..." : "Create Batch"}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {batches.map((batch) => {
          const enrolled = batch.enrolled_count ?? 0;
          const pct = Math.min(100, Math.round((enrolled / Math.max(1, batch.capacity)) * 100));

          return (
            <div
              key={batch.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                      {batch.age_group}
                    </span>
                    <h3 className="mt-2 text-base font-bold text-slate-900">
                      {batch.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Ages {batch.min_age}–{batch.max_age} • {formatINR(batch.monthly_fee)}/month
                    </p>
                  </div>
                  <select
                    value={batch.status}
                    onChange={(e) => updateBatchField(batch.id, { status: e.target.value })}
                    className={`rounded-lg border px-2 py-1 text-xs font-semibold ${
                      batch.status === "Open"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : batch.status === "Full"
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-slate-200 bg-slate-100 text-slate-600"
                    }`}
                  >
                    <option value="Open">Open</option>
                    <option value="Full">Full</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>

                <div className="mt-4 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{batch.schedule_days}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{batch.time_slot}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{batch.field_location}</span>
                  </div>
                </div>

                {/* Capacity Bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1 font-medium text-slate-700">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {enrolled} / {batch.capacity} enrolled
                    </span>
                    {(batch.waitlisted_count ?? 0) > 0 && (
                      <span className="font-semibold text-sky-700">
                        +{batch.waitlisted_count} waitlisted
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 90 ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <select
                  value={batch.coach_id ? String(batch.coach_id) : ""}
                  onChange={(e) =>
                    updateBatchField(batch.id, {
                      coach_id: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="">Unassigned Coach</option>
                  {coaches.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => deleteBatch(batch)}
                  title="Delete Batch"
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
