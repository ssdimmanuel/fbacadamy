import { useMemo, useState } from "react";
import { CreditCard, Printer, Receipt, X } from "lucide-react";
import type { Student } from "@/lib/types";
import { formatINR } from "@/lib/format";

interface PaymentsTabProps {
  students: Student[];
  onRefresh: () => Promise<void>;
}

export function PaymentsTab({ students, onRefresh }: PaymentsTabProps) {
  const [filter, setFilter] = useState("all");
  const [payingStudent, setPayingStudent] = useState<Student | null>(null);
  const [receiptStudent, setReceiptStudent] = useState<Student | null>(null);
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI / GPay / PhonePe");
  const [paymentRef, setPaymentRef] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (filter === "all") return true;
      return s.payment_status === filter;
    });
  }, [students, filter]);

  const totals = useMemo(() => {
    const collected = students.reduce((sum, s) => sum + Number(s.amount_paid || 0), 0);
    const outstanding = students
      .filter((s) => s.enrollment_status === "Approved" || s.enrollment_status === "Pending")
      .reduce((sum, s) => sum + Math.max(0, Number(s.fee_amount || 0) - Number(s.amount_paid || 0)), 0);
    const paidCount = students.filter((s) => s.payment_status === "Paid").length;
    return { collected, outstanding, paidCount };
  }, [students]);

  function openPaymentModal(student: Student) {
    setPayingStudent(student);
    setAmountPaid(String(student.fee_amount));
    setPaymentMethod(student.payment_method || "UPI / GPay / PhonePe");
    setPaymentRef(
      student.payment_reference || `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
    );
  }

  async function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payingStudent) return;
    setSaving(true);
    try {
      await fetch(`/api/students/${payingStudent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount_paid: Number(amountPaid),
          payment_method: paymentMethod,
          payment_reference: paymentRef,
          paid_at: new Date().toISOString().slice(0, 10),
        }),
      });
      setPayingStudent(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Fee KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Total Collected
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">
            {formatINR(totals.collected)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
            Outstanding Fees
          </p>
          <p className="mt-1 text-2xl font-extrabold text-amber-900">
            {formatINR(totals.outstanding)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Fully Paid Students
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {totals.paidCount} / {students.length}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {["all", "Pending", "Partial", "Paid"].map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === status
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {status === "all" ? "All Payments" : status}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Fee / Paid</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Method &amp; Ref</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => {
                const balance = Math.max(0, s.fee_amount - s.amount_paid);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{s.student_name}</p>
                      <p className="font-mono text-xs text-slate-500">{s.enrollment_code}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {s.age_group} — {s.batch_name}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {formatINR(s.amount_paid)} / {formatINR(s.fee_amount)}
                      </p>
                      {balance > 0 && (
                        <p className="text-xs text-amber-700">{formatINR(balance)} due</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.payment_status === "Paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : s.payment_status === "Partial"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {s.payment_method ? (
                        <>
                          <p className="font-medium text-slate-800">{s.payment_method}</p>
                          <p className="font-mono text-slate-500">{s.payment_reference}</p>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPaymentModal(s)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Record Fee
                        </button>
                        {s.amount_paid > 0 && (
                          <button
                            type="button"
                            onClick={() => setReceiptStudent(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Receipt
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {payingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSavePayment}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Record Fee Payment</h3>
                <p className="text-xs text-slate-500">
                  {payingStudent.student_name} • Monthly Fee: {formatINR(payingStudent.fee_amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingStudent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Total Amount Paid (₹)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step="1"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="UPI / GPay / PhonePe">UPI / GPay / PhonePe</option>
                  <option value="Bank Transfer (IMPS / NEFT)">Bank Transfer (IMPS / NEFT)</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Credit / Debit Card</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Receipt / Transaction Reference
                </label>
                <input
                  type="text"
                  required
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingStudent(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {saving ? "Saving..." : "Save Payment"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                  PitchSide Football Academy
                </p>
                <h3 className="text-lg font-extrabold text-slate-900">Payment Receipt</h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptStudent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 no-print"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt Reference</span>
                <span className="font-mono font-semibold text-slate-900">
                  {receiptStudent.payment_reference || "N/A"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Date</span>
                <span className="font-medium text-slate-900">
                  {receiptStudent.paid_at || new Date().toISOString().slice(0, 10)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Enrollment ID</span>
                <span className="font-mono font-medium text-slate-900">
                  {receiptStudent.enrollment_code}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Student Name</span>
                <span className="font-semibold text-slate-900">
                  {receiptStudent.student_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Parent / Guardian</span>
                <span className="text-slate-900">{receiptStudent.parent_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Coaching Batch</span>
                <span className="text-slate-900">
                  {receiptStudent.age_group} — {receiptStudent.batch_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method</span>
                <span className="text-slate-900">{receiptStudent.payment_method || "—"}</span>
              </div>

              <div className="my-3 border-t border-dashed border-slate-300 pt-3">
                <div className="flex justify-between text-base font-bold text-slate-900">
                  <span>Amount Paid</span>
                  <span className="text-emerald-700">{formatINR(receiptStudent.amount_paid)}</span>
                </div>
                <div className="mt-1 flex justify-between text-xs text-slate-500">
                  <span>Remaining Balance</span>
                  <span>
                    {formatINR(Math.max(0, receiptStudent.fee_amount - receiptStudent.amount_paid))}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setReceiptStudent(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700"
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
