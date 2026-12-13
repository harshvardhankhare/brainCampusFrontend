import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  GraduationCap,
  Users,
  IndianRupee,
  Wallet,
  TrendingUp,
  TrendingDown,
  Scale,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import api from "../../api/axios";
import "./DashboardHome.css";

interface DashboardData {
  totalStudents?: number;
  totalStaff?: number;
  totalIncome?: number;
  totalExpenses?: number;
  netAmount?: number;
  fees?: {
    totalFees?: number;
    collected?: number;
    remaining?: number;
    studentsPaid?: number;
    studentsPending?: number;
  };
  salary?: {
    totalDue?: number;
    totalPaid?: number;
    totalPending?: number;
    staffPaid?: number;
    staffPending?: number;
  };
  expenses?: {
    totalExpenses?: number;
  };
}

type Tone = "info" | "success" | "warning" | "danger";

/* ---------- helpers ---------- */

const pad = (n: number) => String(n).padStart(2, "0");

// Local date -> "YYYY-MM-DD".
// toISOString() converts to UTC first, which shifts the day in zones ahead of UTC (e.g. IST).
const toLocalISODate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const formatCurrency = (value?: number | null) =>
  currencyFormatter.format(Number(value ?? 0));

const formatCount = (value?: number | null) =>
  Number(value ?? 0).toLocaleString("en-IN");

const percent = (part?: number | null, total?: number | null) => {
  const t = Number(total ?? 0);
  if (t <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((Number(part ?? 0) / t) * 100)));
};

/* ---------- small components ---------- */

const ProgressBar = ({ label, value }: { label: string; value: number }) => (
  <div className="dash-progress">
    <div className="dash-progress-meta">
      <span>{label}</span>
      <strong>{value}%</strong>
    </div>
    <div
      className="dash-progress-track"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="dash-progress-fill" style={{ width: `${value}%` }} />
    </div>
  </div>
);

interface SummaryPanelProps {
  title: string;
  progressLabel: string;
  progress: number;
  rows: { label: string; value: string }[];
}

const SummaryPanel = ({ title, progressLabel, progress, rows }: SummaryPanelProps) => (
  <section className="dash-card">
    <div className="dash-panel-header">
      <h2>{title}</h2>
    </div>
    <div className="dash-panel-body">
      <ProgressBar label={progressLabel} value={progress} />
      {rows.map((row) => (
        <div className="dash-row" key={row.label}>
          <span>{row.label}</span>
          <strong>{row.value}</strong>
        </div>
      ))}
    </div>
  </section>
);

const DashboardSkeleton = () => (
  <div className="dashboard-home" aria-busy="true" aria-label="Loading dashboard">
    <div className="dash-header">
      <div className="skeleton" style={{ width: 140, height: 28 }} />
      <div className="skeleton" style={{ width: 220, height: 14, marginTop: 10 }} />
    </div>

    <div className="dash-stats">
      {Array.from({ length: 4 }).map((_, i) => (
        <div className="dash-card dash-stat" key={i}>
          <div className="skeleton dash-icon" />
          <div className="dash-stat-text">
            <div className="skeleton" style={{ width: 90, height: 12 }} />
            <div className="skeleton" style={{ width: 70, height: 22 }} />
          </div>
        </div>
      ))}
    </div>

    <div className="dash-columns">
      <div className="skeleton skeleton-panel" />
      <div className="skeleton skeleton-panel" />
    </div>
  </div>
);

/* ---------- page ---------- */

const DashboardHome = () => {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const today = new Date();
      const startDate = new Date(today.getFullYear(), today.getMonth(), 1);
      const endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);

      const response = await api.get("/management/dashboard", {
        params: {
          startDate: toLocalISODate(startDate),
          endDate: toLocalISODate(endDate),
        },
      });

      setDashboard(response.data?.data ?? null);
    } catch (err) {
      console.error("Failed to fetch dashboard:", err);

      if (axios.isAxiosError(err) && err.response?.status === 403) {
        setError("You do not have permission to view the dashboard.");
      } else if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to load dashboard.");
      } else {
        setError("Failed to load dashboard.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <div className="dashboard-home">
        <div className="dash-card dash-error" role="alert">
          <p>{error}</p>
          <button type="button" className="dash-retry-btn" onClick={fetchDashboard}>
            <RefreshCw size={14} /> Try again
          </button>
        </div>
      </div>
    );
  }

  if (!dashboard) return null;

  const monthLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date());

  const stats: { label: string; value: string; icon: LucideIcon; tone: Tone }[] = [
    {
      label: "Total Students",
      value: formatCount(dashboard.totalStudents),
      icon: GraduationCap,
      tone: "info",
    },
    {
      label: "Total Staff",
      value: formatCount(dashboard.totalStaff),
      icon: Users,
      tone: "info",
    },
    {
      label: "Fees Collected",
      value: formatCurrency(dashboard.fees?.collected),
      icon: IndianRupee,
      tone: "success",
    },
    {
      label: "Pending Fees",
      value: formatCurrency(dashboard.fees?.remaining),
      icon: Wallet,
      tone: "warning",
    },
  ];

  const netAmount = Number(dashboard.netAmount ?? 0);

  const metrics: {
    label: string;
    value: string;
    icon: LucideIcon;
    tone: Tone;
    negative?: boolean;
  }[] = [
    {
      label: "Total Income",
      value: formatCurrency(dashboard.totalIncome),
      icon: TrendingUp,
      tone: "success",
    },
    {
      label: "Total Expenses",
      value: formatCurrency(dashboard.totalExpenses),
      icon: TrendingDown,
      tone: "danger",
    },
    {
      label: "Net Amount",
      value: formatCurrency(dashboard.netAmount),
      icon: Scale,
      tone: netAmount < 0 ? "danger" : "info",
      negative: netAmount < 0,
    },
  ];

  return (
    <div className="dashboard-home">
      {/* ===== Header ===== */}
      <div className="dash-header">
        <h1 className="dash-title">Overview</h1>
        <p className="dash-subtitle">Overview of your school for {monthLabel}</p>
      </div>

      {/* ===== Main statistics ===== */}
      <div className="dash-stats">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div className="dash-card dash-stat" key={label}>
            <div className={`dash-icon tone-${tone}`}>
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="dash-stat-text">
              <span className="dash-label">{label}</span>
              <strong className="dash-value">{value}</strong>
            </div>
          </div>
        ))}
      </div>

      {/* ===== Financial overview ===== */}
      <section className="dash-section">
        <h2 className="dash-section-title">Financial Overview</h2>
        <div className="dash-metrics">
          {metrics.map(({ label, value, icon: Icon, tone, negative }) => (
            <div className="dash-card dash-metric" key={label}>
              <div className="dash-metric-top">
                <span className="dash-label">{label}</span>
                <div className={`dash-icon dash-icon--sm tone-${tone}`}>
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                </div>
              </div>
              <strong className={`dash-metric-value${negative ? " is-negative" : ""}`}>
                {value}
              </strong>
            </div>
          ))}
        </div>
      </section>

      {/* ===== Fees & salary ===== */}
      <div className="dash-columns">
        <SummaryPanel
          title="Fee Summary"
          progressLabel="Collected"
          progress={percent(dashboard.fees?.collected, dashboard.fees?.totalFees)}
          rows={[
            { label: "Total Fees", value: formatCurrency(dashboard.fees?.totalFees) },
            { label: "Collected", value: formatCurrency(dashboard.fees?.collected) },
            { label: "Remaining", value: formatCurrency(dashboard.fees?.remaining) },
            { label: "Students Paid", value: formatCount(dashboard.fees?.studentsPaid) },
            { label: "Students Pending", value: formatCount(dashboard.fees?.studentsPending) },
          ]}
        />

        <SummaryPanel
          title="Salary Summary"
          progressLabel="Paid"
          progress={percent(dashboard.salary?.totalPaid, dashboard.salary?.totalDue)}
          rows={[
            { label: "Total Due", value: formatCurrency(dashboard.salary?.totalDue) },
            { label: "Total Paid", value: formatCurrency(dashboard.salary?.totalPaid) },
            { label: "Total Pending", value: formatCurrency(dashboard.salary?.totalPending) },
            { label: "Staff Paid", value: formatCount(dashboard.salary?.staffPaid) },
            { label: "Staff Pending", value: formatCount(dashboard.salary?.staffPending) },
          ]}
        />
      </div>

      {/* ===== Expense summary ===== */}
      <section className="dash-card dash-expense">
        <span className="dash-label">Total Expenses</span>
        <strong className="dash-value">
          {formatCurrency(dashboard.expenses?.totalExpenses)}
        </strong>
      </section>
    </div>
  );
};

export default DashboardHome;