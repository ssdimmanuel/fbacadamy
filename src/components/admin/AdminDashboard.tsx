import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  IndianRupee,
  RefreshCw,
  Users,
} from "lucide-react";
import type {
  Batch,
  Coach,
  DashboardSummary,
  SessionCancellation,
  Student,
} from "@/lib/types";
import { formatINR } from "@/lib/format";
import {
  apiGetBatches,
  apiGetCoaches,
  apiGetDashboard,
  apiGetSessionCancellations,
  apiGetStudents,
} from "@/lib/api";
import { EnrollmentsTab } from "./EnrollmentsTab";
import { BatchesTab } from "./BatchesTab";
import { SessionsTab } from "./SessionsTab";
import { PaymentsTab } from "./PaymentsTab";
import { AttendanceCoachesTab } from "./AttendanceCoachesTab";

type TabId = "enrollments" | "batches" | "sessions" | "payments" | "attendance";

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<TabId>("enrollments");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [cancellations, setCancellations] = useState<SessionCancellation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashData, studData, batchData, coachData, cancelData] = await Promise.all([
        apiGetDashboard(),
        apiGetStudents(),
        apiGetBatches(),
        apiGetCoaches(),
        apiGetSessionCancellations(),
      ]);

      setSummary(dashData);
      setStudents(studData);
      setBatches(batchData);
      setCoaches(coachData);
      setCancellations(cancelData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: "enrollments",
      label: "Enrollments",
      icon: <Users className="h-4 w-4" />,
      badge: summary?.pendingStudents || undefined,
    },
    {
      id: "batches",
      label: "Batches & Schedules",
      icon: <CalendarDays className="h-4 w-4" />,
    },
    {
      id: "sessions",
      label: "Upcoming Sessions (4 Weeks)",
      icon: <CalendarClock className="h-4 w-4" />,
      badge: cancellations.length || undefined,
    },
    {
      id: "payments",
      label: "Fees & Payments",
      icon: <CreditCard className="h-4 w-4" />,
    },
    {
      id: "attendance",
      label: "Attendance & Coaches",
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Academy Admin &amp; Coach Portal
          </h1>
          <p className="text-sm text-slate-500">
            Review student applications, manage coaching batches, collect fees, and log daily attendance.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Data
        </button>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 no-print">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Enrollments
            </span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {summary?.totalStudents ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <span className="font-semibold text-emerald-700">
              {summary?.approvedStudents ?? 0} approved
            </span>{" "}
            • {summary?.pendingStudents ?? 0} pending • {summary?.waitlistedStudents ?? 0} waitlisted
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Batches
            </span>
            <CalendarDays className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {summary?.activeBatches ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Led by {summary?.totalCoaches ?? 0} licensed coaches
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Fees Collected
            </span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {formatINR(summary?.totalRevenue ?? 0)}
          </p>
          <p className="mt-1 text-xs text-amber-700">
            {formatINR(summary?.pendingFees ?? 0)} pending collection
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Attendance Rate
            </span>
            <ClipboardCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {summary?.attendanceRate ?? 0}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across all recorded training sessions
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 no-print">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    active ? "bg-emerald-500 text-white" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === "enrollments" && (
          <EnrollmentsTab students={students} batches={batches} onRefresh={loadAll} />
        )}
        {activeTab === "batches" && (
          <BatchesTab batches={batches} coaches={coaches} onRefresh={loadAll} />
        )}
        {activeTab === "sessions" && (
          <SessionsTab
            batches={batches}
            cancellations={cancellations}
            onRefresh={loadAll}
          />
        )}
        {activeTab === "payments" && (
          <PaymentsTab students={students} onRefresh={loadAll} />
        )}
        {activeTab === "attendance" && (
          <AttendanceCoachesTab batches={batches} coaches={coaches} onRefresh={loadAll} />
        )}
      </div>
    </div>
  );
}
