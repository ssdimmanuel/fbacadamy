import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import type { Batch, Student } from "@/lib/types";
import { formatINR } from "@/lib/format";

interface EnrollmentFormState {
  student_name: string;
  date_of_birth: string;
  gender: string;
  preferred_position: string;
  skill_level: string;
  jersey_size: string;
  parent_name: string;
  parent_email: string;
  parent_phone: string;
  emergency_contact: string;
  medical_notes: string;
  batch_id: string;
}

const initialForm: EnrollmentFormState = {
  student_name: "",
  date_of_birth: "",
  gender: "Male",
  preferred_position: "Midfielder",
  skill_level: "Beginner",
  jersey_size: "YM",
  parent_name: "",
  parent_email: "",
  parent_phone: "",
  emergency_contact: "",
  medical_notes: "",
  batch_id: "",
};

export function EnrollmentPortal() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(true);
  const [form, setForm] = useState<EnrollmentFormState>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedStudent, setSubmittedStudent] = useState<Student | null>(null);
  const [wasWaitlisted, setWasWaitlisted] = useState(false);

  async function loadBatches() {
    try {
      setLoadingBatches(true);
      const res = await fetch("/api/batches", { cache: "no-store" });
      const data = await res.json();
      const loaded: Batch[] = data.batches ?? [];
      setBatches(loaded);
      if (loaded.length > 0 && !form.batch_id) {
        const firstOpen = loaded.find((b) => b.status !== "Closed") ?? loaded[0];
        setForm((prev) => ({ ...prev, batch_id: String(firstOpen.id) }));
      }
    } catch {
      setError("Could not load available coaching batches.");
    } finally {
      setLoadingBatches(false);
    }
  }

  useEffect(() => {
    loadBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedBatch = useMemo(
    () => batches.find((b) => String(b.id) === form.batch_id) ?? null,
    [batches, form.batch_id]
  );

  const calculatedAge = useMemo(() => {
    if (!form.date_of_birth) return null;
    const dob = new Date(form.date_of_birth);
    if (Number.isNaN(dob.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    return age;
  }, [form.date_of_birth]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          batch_id: Number(form.batch_id),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit enrollment.");
        return;
      }

      setSubmittedStudent(data.student);
      setWasWaitlisted(Boolean(data.waitlisted));
      await loadBatches();
    } catch {
      setError("Network error while submitting enrollment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setSubmittedStudent(null);
    setWasWaitlisted(false);
    setError("");
    setForm({
      ...initialForm,
      batch_id: batches[0] ? String(batches[0].id) : "",
    });
  }

  return (
    <div className="pb-16">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.22),transparent_45%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
              <Sparkles className="h-3.5 w-3.5" />
              2026 Season Admissions Open • Ages 5–18
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Enroll in PitchSide Football Academy
            </h1>
            <p className="mt-4 text-base text-slate-300 sm:text-lg">
              AIFF &amp; AFC licensed coaching across Tamil Nadu, structured
              age-group batches, small player-to-coach ratios, and clear
              development pathways from Little Kickers (U-8) to Elite Showcase
              (U-18).
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-sm text-slate-200">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Licensed Coaches
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5">
                <Users className="h-4 w-4 text-emerald-400" />
                Live Batch Availability
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Instant Enrollment ID
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Batches Strip */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              1. Choose a Coaching Batch
            </h2>
            <p className="text-sm text-slate-500">
              Click any age-group batch below to select it for enrollment.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {batches.length} programs available
          </span>
        </div>

        {loadingBatches ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {batches.map((batch) => {
              const enrolled = batch.enrolled_count ?? 0;
              const spotsLeft = Math.max(0, batch.capacity - enrolled);
              const isSelected = String(batch.id) === form.batch_id;
              const isFull = spotsLeft === 0 || batch.status === "Full";
              const isClosed = batch.status === "Closed";

              return (
                <button
                  key={batch.id}
                  type="button"
                  disabled={isClosed}
                  onClick={() => {
                    setForm((prev) => ({ ...prev, batch_id: String(batch.id) }));
                    document
                      .getElementById("enrollment-form")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500/30 shadow-sm"
                      : "border-slate-200 bg-white hover:border-emerald-300 hover:shadow-sm"
                  } ${isClosed ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                        {batch.age_group}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          isClosed
                            ? "bg-slate-100 text-slate-500"
                            : isFull
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {isClosed
                          ? "Closed"
                          : isFull
                          ? "Waitlist Only"
                          : `${spotsLeft} spots left`}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                      {batch.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Ages {batch.min_age}–{batch.max_age} •{" "}
                      {batch.coach_name || "TBD Coach"}
                    </p>
                  </div>

                  <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{batch.schedule_days}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{batch.time_slot}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1.5">
                      <span className="font-bold text-slate-900">
                        {formatINR(batch.monthly_fee)}
                        <span className="font-normal text-slate-500">/mo</span>
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {isSelected ? "Selected ✓" : "Select →"}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Enrollment Form or Success Confirmation */}
      <section
        id="enrollment-form"
        className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        {submittedStudent ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {wasWaitlisted
                    ? "Added to Batch Waitlist"
                    : "Enrollment Application Submitted!"}
                </h2>
                <p className="text-sm text-slate-600">
                  Keep your enrollment code for fee payment and check-in.
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-slate-50 p-5 ring-1 ring-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Enrollment Code
                </span>
                <span className="rounded-lg bg-emerald-600 px-3 py-1 font-mono text-sm font-bold text-white">
                  {submittedStudent.enrollment_code}
                </span>
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Player Name</dt>
                  <dd className="font-semibold text-slate-900">
                    {submittedStudent.student_name} (Age {submittedStudent.age})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Assigned Batch</dt>
                  <dd className="font-semibold text-slate-900">
                    {submittedStudent.age_group} — {submittedStudent.batch_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Status</dt>
                  <dd className="font-semibold text-amber-700">
                    {submittedStudent.enrollment_status}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Monthly Coaching Fee</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatINR(submittedStudent.fee_amount)} (Payment Pending)
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
              >
                Enroll Another Student
              </button>
              <Link
                to="/admin"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Open Admin Portal to Approve &amp; Collect Fee
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-3">
            {/* Main Form */}
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-2"
            >
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-xl font-bold text-slate-900">
                  2. Student &amp; Parent Registration Form
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Complete player details, guardian contact info, and any
                  medical notes for our coaching staff.
                </p>
              </div>

              {error && (
                <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Player Info */}
              <div className="mt-6">
                <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-700">
                  <User className="h-4 w-4" />
                  Player Information
                </h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-slate-700">
                      Student Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Mateo Alvarez"
                      value={form.student_name}
                      onChange={(e) =>
                        setForm({ ...form, student_name: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Date of Birth *{" "}
                      {calculatedAge !== null && (
                        <span className="ml-1 text-xs font-semibold text-emerald-700">
                          (Age {calculatedAge})
                        </span>
                      )}
                    </label>
                    <input
                      type="date"
                      required
                      value={form.date_of_birth}
                      onChange={(e) =>
                        setForm({ ...form, date_of_birth: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Gender
                    </label>
                    <select
                      value={form.gender}
                      onChange={(e) =>
                        setForm({ ...form, gender: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Preferred Position
                    </label>
                    <select
                      value={form.preferred_position}
                      onChange={(e) =>
                        setForm({ ...form, preferred_position: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="Forward">Forward / Striker</option>
                      <option value="Midfielder">Midfielder</option>
                      <option value="Defender">Defender</option>
                      <option value="Goalkeeper">Goalkeeper</option>
                      <option value="Undecided">Undecided / All-round</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Experience / Skill Level
                    </label>
                    <select
                      value={form.skill_level}
                      onChange={(e) =>
                        setForm({ ...form, skill_level: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="Beginner">Beginner (New to football)</option>
                      <option value="Intermediate">
                        Intermediate (School / recreational)
                      </option>
                      <option value="Advanced">
                        Advanced (Competitive / club)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Training Kit / Jersey Size
                    </label>
                    <select
                      value={form.jersey_size}
                      onChange={(e) =>
                        setForm({ ...form, jersey_size: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="YXS">Youth XS</option>
                      <option value="YS">Youth S</option>
                      <option value="YM">Youth M</option>
                      <option value="YL">Youth L</option>
                      <option value="S">Adult S</option>
                      <option value="M">Adult M</option>
                      <option value="L">Adult L</option>
                      <option value="XL">Adult XL</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Selected Batch *
                    </label>
                    <select
                      required
                      value={form.batch_id}
                      onChange={(e) =>
                        setForm({ ...form, batch_id: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="">Select a batch...</option>
                      {batches.map((b) => (
                        <option
                          key={b.id}
                          value={b.id}
                          disabled={b.status === "Closed"}
                        >
                          {b.age_group} — {b.name} ({formatINR(b.monthly_fee)}/mo)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Parent / Guardian Info */}
              <div className="mt-8 border-t border-slate-100 pt-6">
                <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-700">
                  <Users className="h-4 w-4" />
                  Parent / Guardian Contact
                </h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Parent / Guardian Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Maria Alvarez"
                      value={form.parent_name}
                      onChange={(e) =>
                        setForm({ ...form, parent_name: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="parent@example.com"
                      value={form.parent_email}
                      onChange={(e) =>
                        setForm({ ...form, parent_email: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98400 12345"
                      value={form.parent_phone}
                      onChange={(e) =>
                        setForm({ ...form, parent_phone: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Emergency Contact (Name &amp; Phone)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Priya Kumar - +91 98400 54321"
                      value={form.emergency_contact}
                      onChange={(e) =>
                        setForm({ ...form, emergency_contact: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* Medical Notes */}
              <div className="mt-8 border-t border-slate-100 pt-6">
                <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-700">
                  <HeartPulse className="h-4 w-4" />
                  Medical &amp; Safety Information
                </h3>
                <div className="mt-3">
                  <label className="block text-sm font-medium text-slate-700">
                    Allergies, Asthma, Injuries, or Special Notes
                  </label>
                  <textarea
                    rows={3}
                    placeholder="List any allergies, medications (e.g., inhaler), or recent injuries coaches should be aware of..."
                    value={form.medical_notes}
                    onChange={(e) =>
                      setForm({ ...form, medical_notes: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="mt-8 flex items-center justify-end gap-3 border-t border-slate-100 pt-6">
                <button
                  type="submit"
                  disabled={submitting || !form.batch_id}
                  className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting
                    ? "Submitting Enrollment..."
                    : "Submit Student Enrollment"}
                </button>
              </div>
            </form>

            {/* Sidebar Summary */}
            <aside className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Selected Program Summary
                </h3>
                {selectedBatch ? (
                  <div className="mt-4 space-y-4">
                    <div>
                      <span className="rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                        {selectedBatch.age_group}
                      </span>
                      <h4 className="mt-2 text-lg font-bold text-slate-900">
                        {selectedBatch.name}
                      </h4>
                      <p className="text-xs text-slate-500">
                        Recommended Ages {selectedBatch.min_age}–
                        {selectedBatch.max_age}
                      </p>
                    </div>

                    <div className="space-y-2.5 border-y border-slate-100 py-4 text-sm text-slate-700">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-emerald-600" />
                        <span>{selectedBatch.schedule_days}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-emerald-600" />
                        <span>{selectedBatch.time_slot}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-emerald-600" />
                        <span>{selectedBatch.field_location}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-emerald-600" />
                        <span>
                          Head Coach:{" "}
                          <strong>{selectedBatch.coach_name || "TBD"}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between">
                      <span className="text-sm text-slate-600">
                        Monthly Coaching Fee
                      </span>
                      <span className="text-2xl font-extrabold text-slate-900">
                        {formatINR(selectedBatch.monthly_fee)}
                      </span>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">
                        What&apos;s Included:
                      </p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4">
                        <li>3 structured pitch sessions per week</li>
                        <li>Academy training jersey &amp; shorts</li>
                        <li>Mid-season player progress report</li>
                        <li>Weekend friendly matches</li>
                      </ul>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    Select a coaching batch to view schedule and fee details.
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}
