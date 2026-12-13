import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { CreditCard } from "lucide-react";
import api from "../../../api/axios";
import "../StudentPages.css";

type FeeRecord = {
  id: string | number;
  amount?: number | string;
  paidAmount?: number | string;
  pendingAmount?: number | string;
  feeType?: string;
  description?: string;
  feeMonth?: number | string;
  academicYear?: string;
  dueDate?: string;
  status?: string;
};

const formatCurrency = (amount: unknown) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const StudentFees = () => {
  const { user, studentDetails, studentDetailsLoading, studentDetailsError } = useSelector((state: any) => state.auth);
  const student = studentDetails || user?.student;
  const studentId = student?.id || student?.studentId || user?.studentId;
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    setLoading(true);
    setError("");
    api.get(`/student-fees/student/${studentId}`)
      .then((response) => { if (active) setFees(response.data.data || []); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "Fee information is unavailable right now."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [studentId]);

  const summary = useMemo(() => fees.reduce((totals, fee) => {
    const amount = Number(fee.amount || 0);
    const paid = fee.paid === true ? amount : Number(fee.paidAmount || 0);
    const outstanding = fee.pendingAmount === undefined
      ? Math.max(amount - paid, 0)
      : Number(fee.pendingAmount || 0);
    totals.total += amount;
    totals.paid += paid;
    totals.pending += outstanding;
    return totals;
  }, { total: 0, paid: 0, pending: 0 }), [fees]);

  return (
    <div className="student-page">
      <div className="student-page-header"><span className="student-kicker">FEE OVERVIEW</span><h1>School fees</h1><p>See your fee records and payment progress.</p></div>
      {studentDetailsLoading ? <div className="student-empty">Loading your student details…</div> : studentDetailsError ? (
        <div className="student-empty"><h2>Couldn’t load your student record</h2><p>{studentDetailsError}</p></div>
      ) : !studentId ? (
        <div className="student-empty"><span className="student-empty-icon"><CreditCard size={23} /></span><h2>Fee records will show here</h2><p>Your account is not linked to a student record yet. Please contact your school office to connect it.</p></div>
      ) : loading ? <div className="student-empty">Loading your fee details…</div> : error ? <div className="student-empty"><h2>Couldn’t load fees</h2><p>{error}</p></div> : (
        <>
          <div className="student-fee-summary">
            <article><span>Total fees</span><strong>{formatCurrency(summary.total)}</strong><small>For the records available</small></article>
            <article className="paid-summary"><span>Paid so far</span><strong>{formatCurrency(summary.paid)}</strong><small>Thank you for staying on track</small></article>
            <article className="pending-summary"><span>Remaining</span><strong>{formatCurrency(summary.pending)}</strong><small>{summary.pending ? "Outstanding balance" : "You're all caught up"}</small></article>
          </div>
          <section className="student-fee-list"><div className="student-fee-list-heading"><h2>Fee breakdown</h2><span>{fees.length} record{fees.length === 1 ? "" : "s"}</span></div>
            {fees.length === 0 ? <div className="student-fee-empty">No fee records have been added yet.</div> : <div className="student-fee-table-wrap"><table className="student-fee-table"><thead><tr><th>Fee</th><th>Academic year</th><th>Amount</th><th>Paid</th><th>Pending</th><th>Due date</th><th>Status</th></tr></thead><tbody>{fees.map((fee) => {
              const status = String(fee.status || (Number(fee.paidAmount || 0) > 0 ? "PARTIAL" : "PENDING")).toUpperCase();
              const isPartial = ["PARTIAL", "PARTIALLY_PAID"].includes(status);
              const statusLabel = status === "PAID" || fee.paid === true ? "Paid" : isPartial ? "Partial" : "Pending";
              const feeName = fee.description || (fee.feeType === "LAB_FEE" ? "Lab fee" : fee.feeType) || "School fee";
              const paid = fee.paid === true ? Number(fee.amount || 0) : Number(fee.paidAmount || 0);
              const pending = fee.pendingAmount === undefined ? Math.max(Number(fee.amount || 0) - paid, 0) : Number(fee.pendingAmount || 0);
              return <tr key={fee.id}><td><strong>{feeName}</strong>{fee.feeMonth ? <small>Month {fee.feeMonth}</small> : null}</td><td>{fee.academicYear || "—"}</td><td>{formatCurrency(fee.amount)}</td><td>{formatCurrency(paid)}</td><td>{formatCurrency(pending)}</td><td>{fee.dueDate || "—"}</td><td><span className={`student-fee-status ${isPartial ? "partial" : status === "PAID" || fee.paid === true ? "paid" : "pending"}`}>{statusLabel}</span></td></tr>;
            })}</tbody></table></div>}
          </section>
        </>
      )}
      <p className="student-fees-contact">For payment assistance or questions, reach out to your school office.</p>
    </div>
  );
};

export default StudentFees;
