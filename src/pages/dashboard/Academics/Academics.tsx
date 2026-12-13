import React, { useEffect, useMemo, useState, ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  Users,
  School,
  BookOpen,
  CalendarDays,
  Link2,
  Settings2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  type LucideIcon,
} from "lucide-react";
import api from "../../../api/axios";
import "./Academics.css";

interface AcademicYear {
  id: number;
  name: string;
  active?: boolean;
}

interface SchoolClass {
  id: number;
  name: string;
  section: string;
  academicYear: string;
  active?: boolean;
}

interface ClassSubject {
  id: number;
  classId: number;
  className: string;
  section: string;
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  academicYear: string;
}

interface Exam {
  id: number;
  name: string;
  academicYear: string;
  className: string;
  section?: string;
  startDate: string;
  endDate?: string;
}

interface GroupedClass {
  id: number;
  name: string;
  section: string;
  subjects: string[];
}

/* ---------- helpers ---------- */

// Accepts a plain array or a Spring-style page ({ content: [...] }); anything else -> []
const getPageItems = <T,>(payload: any): T[] =>
  Array.isArray(payload) ? payload : Array.isArray(payload?.content) ? payload.content : [];

const getCount = (counts: any, ...keys: string[]) => {
  const value = keys.map((key) => counts?.[key]).find((item) => item !== undefined && item !== null);
  return Number(value) || 0;
};

// "2026-12-20" -> "20 Dec 2026" (parsed as a local date, so no time-zone shift)
const formatDate = (value?: string) => {
  if (!value) return "";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
};

const getPageNumbers = (page: number, totalPages: number): (number | string)[] => {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i);
  const pages: (number | string)[] = [0];
  if (page > 2) pages.push("...");
  for (let i = Math.max(1, page - 1); i <= Math.min(totalPages - 2, page + 1); i++) pages.push(i);
  if (page < totalPages - 3) pages.push("...");
  pages.push(totalPages - 1);
  return pages;
};

/* ---------- small components ---------- */

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

const Pagination = ({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) => {
  if (total <= 0) return null;

  const from = page * pageSize + 1;
  const to = Math.min((page + 1) * pageSize, total);

  return (
    <div className="acad-pager">
      <span className="acad-pager-info">
        Showing {from}–{to} of {total}
      </span>

      <label className="acad-pager-size">
        Rows per page
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
        >
          {[10, 25, 50, 100].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>

      {totalPages > 1 && (
        <div className="acad-pager-controls">
          <button
            type="button"
            onClick={() => onPageChange(0)}
            disabled={page === 0}
            aria-label="First page"
          >
            <ChevronsLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => onPageChange(Math.max(0, page - 1))}
            disabled={page === 0}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>

          {getPageNumbers(page, totalPages).map((number, index) =>
            number === "..." ? (
              <span key={`ellipsis-${index}`} className="acad-pager-ellipsis">
                …
              </span>
            ) : (
              <button
                type="button"
                key={number}
                className={page === number ? "active" : ""}
                onClick={() => onPageChange(number as number)}
                aria-current={page === number ? "page" : undefined}
              >
                {(number as number) + 1}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
            disabled={page >= totalPages - 1}
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => onPageChange(totalPages - 1)}
            disabled={page >= totalPages - 1}
            aria-label="Last page"
          >
            <ChevronsRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
};

const SkeletonRows = ({ count = 4 }: { count?: number }) => (
  <>
    {Array.from({ length: count }).map((_, i) => (
      <div className="acad-row" key={i} aria-hidden="true">
        <div className="acad-skeleton" style={{ width: "40%", height: 14 }} />
        <div className="acad-skeleton" style={{ width: "70%", height: 12, marginTop: 10 }} />
      </div>
    ))}
  </>
);

/* ---------- page ---------- */

const Academics: React.FC = () => {
  const navigate = useNavigate();

  const [pageSize, setPageSize] = useState(10);
  const [refreshKey, setRefreshKey] = useState(0);

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [yearsLoaded, setYearsLoaded] = useState(false);
  const [selectedYear, setSelectedYear] = useState<string>("");

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classSubjects, setClassSubjects] = useState<ClassSubject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);

  const [classesPage, setClassesPage] = useState(0);
  const [examsPage, setExamsPage] = useState(0);
  const [classesTotalPages, setClassesTotalPages] = useState(0);
  const [classesTotalElements, setClassesTotalElements] = useState(0);
  const [examsTotalPages, setExamsTotalPages] = useState(0);
  const [examsTotalElements, setExamsTotalElements] = useState(0);

  const [dashboardCounts, setDashboardCounts] = useState<Record<string, number>>({});

  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingExams, setLoadingExams] = useState(true);
  const [loadingCounts, setLoadingCounts] = useState(true);

  /* ----- academic years (once) ----- */
  useEffect(() => {
    const fetchYears = async () => {
      try {
        const response = await api.get("/academic-years");
        const yearsList = getPageItems<AcademicYear>(response.data?.data);
        setAcademicYears(yearsList);

        if (yearsList.length > 0) {
          const activeYear = yearsList.find((y) => y.active) || yearsList[0];
          setSelectedYear(activeYear.name);
        }
      } catch (err) {
        console.error("Failed to fetch academic years:", err);
      } finally {
        setYearsLoaded(true);
      }
    };

    fetchYears();
  }, []);

  /* ----- classes (paged, per year) ----- */
  useEffect(() => {
    if (!yearsLoaded) return;
    let cancelled = false;

    const load = async () => {
      try {
        setLoadingClasses(true);
        const response = await api.get("/classes", {
          params: { academicYear: selectedYear || undefined, page: classesPage, size: pageSize },
        });
        if (cancelled) return;

        const data = response.data?.data || {};
        const items = getPageItems<SchoolClass>(data);
        setClasses(items);
        setClassesTotalPages(data.totalPages ?? (items.length ? 1 : 0));
        setClassesTotalElements(data.totalElements ?? items.length);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load classes:", err);
          setClasses([]);
          setClassesTotalPages(0);
          setClassesTotalElements(0);
        }
      } finally {
        if (!cancelled) setLoadingClasses(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [yearsLoaded, selectedYear, classesPage, pageSize, refreshKey]);

  /* ----- class-subject assignments ----- */
  useEffect(() => {
    if (!yearsLoaded) return;
    let cancelled = false;

    const load = async () => {
      try {
        const response = await api.get("/class-subjects");
        if (!cancelled) setClassSubjects(getPageItems<ClassSubject>(response.data?.data));
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load class subjects:", err);
          setClassSubjects([]);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [yearsLoaded, refreshKey]);

  /* ----- exams (paged, per year) ----- */
  useEffect(() => {
    if (!yearsLoaded) return;
    let cancelled = false;

    const load = async () => {
      try {
        setLoadingExams(true);
        const response = await api.get("/exams", {
          params: { academicYear: selectedYear || undefined, page: examsPage, size: pageSize },
        });
        if (cancelled) return;

        const data = response.data?.data || {};
        const items = getPageItems<Exam>(data);
        setExams(items);
        setExamsTotalPages(data.totalPages ?? (items.length ? 1 : 0));
        setExamsTotalElements(data.totalElements ?? items.length);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load exams:", err);
          setExams([]);
          setExamsTotalPages(0);
          setExamsTotalElements(0);
        }
      } finally {
        if (!cancelled) setLoadingExams(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [yearsLoaded, selectedYear, examsPage, pageSize, refreshKey]);

  /* ----- dashboard counts ----- */
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        setLoadingCounts(true);
        const response = await api.get("/management/dashboard/counts");
        if (!cancelled) setDashboardCounts(response.data?.data || {});
      } catch (err) {
        console.error("Failed to load dashboard counts:", err);
      } finally {
        if (!cancelled) setLoadingCounts(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  /* ----- derived data ----- */
  const groupedClasses = useMemo<GroupedClass[]>(() => {
    return classes
      .filter((c) => !selectedYear || c.academicYear === selectedYear)
      .map((cls) => {
        const assignedSubjects = classSubjects.filter(
          (cs) =>
            String(cs.classId) === String(cls.id) ||
            (cs.className === cls.name &&
              cs.section === cls.section &&
              (!selectedYear || cs.academicYear === selectedYear))
        );
        return {
          id: cls.id,
          name: cls.name,
          section: cls.section,
          subjects: Array.from(new Set(assignedSubjects.map((cs) => cs.subjectName))).sort(),
        };
      });
  }, [classes, classSubjects, selectedYear]);

  const upcomingExams = useMemo(() => {
    return exams
      .filter((exam) => !selectedYear || exam.academicYear === selectedYear)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  }, [exams, selectedYear]);

  const stats = useMemo<{ label: string; value: number; icon: LucideIcon }[]>(
    () => [
      {
        label: "Total Students",
        value: getCount(dashboardCounts, "students", "studentCount", "totalStudents"),
        icon: GraduationCap,
      },
      {
        label: "Total Teachers",
        value: getCount(dashboardCounts, "teachers", "teacherCount", "totalTeachers"),
        icon: Users,
      },
      {
        label: "Total Classes",
        value: getCount(dashboardCounts, "classes", "classCount", "totalClasses"),
        icon: School,
      },
      {
        label: "Total Subjects",
        value: getCount(dashboardCounts, "subjects", "subjectCount", "totalSubjects"),
        icon: BookOpen,
      },
      {
        label: "Total Exams",
        value: getCount(dashboardCounts, "exams", "examCount", "totalExams"),
        icon: CalendarDays,
      },
      {
        label: "Class-Subject Assignments",
        value: getCount(
          dashboardCounts,
          "classSubjectAssignments",
          "classSubjectCount",
          "classSubjects",
          "assignments",
          "totalClassSubjectAssignments",
          "totalAssignments"
        ),
        icon: Link2,
      },
    ],
    [dashboardCounts]
  );

  /* ----- handlers ----- */
  const handleYearChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedYear(e.target.value);
    setClassesPage(0);
    setExamsPage(0);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setClassesPage(0);
    setExamsPage(0);
  };

  const refresh = () => setRefreshKey((key) => key + 1);
  const refreshing = loadingClasses || loadingExams;

  return (
    <div className="academics-page">
      {/* ===== Header ===== */}
      <div className="acad-header">
        <div className="acad-header-left">
          <h1 className="acad-title">Academics</h1>

          <div className="acad-year">
            <label htmlFor="academic-year">Academic Year</label>
            <select
              id="academic-year"
              className="acad-select"
              value={selectedYear}
              onChange={handleYearChange}
              disabled={!yearsLoaded || academicYears.length === 0}
            >
              {!yearsLoaded ? (
                <option value="">Loading...</option>
              ) : academicYears.length === 0 ? (
                <option value="">No years found</option>
              ) : (
                academicYears.map((year) => (
                  <option key={year.id} value={year.name}>
                    {year.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <button
          type="button"
          className="acad-primary-btn"
          onClick={() => navigate("/dashboard/academics/setup")}
        >
          <Settings2 size={16} /> Manage Classes &amp; Subjects
        </button>
      </div>

      {/* ===== Stats ===== */}
      <div className="acad-stats">
        {stats.map(({ label, value, icon: Icon }) => (
          <div className="acad-card acad-stat" key={label}>
            <div className="acad-stat-icon">
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="acad-stat-text">
              <span className="acad-stat-value">
                {loadingCounts ? "—" : value.toLocaleString("en-IN")}
              </span>
              <span className="acad-stat-label">{label}</span>
            </div>
          </div>
        ))}
      </div>

      {/* ===== Classes & exams ===== */}
      <div className="acad-grid">
        {/* Classes & subjects */}
        <section className="acad-card acad-panel">
          <div className="acad-panel-header">
            <h2>Classes &amp; Subjects{selectedYear ? ` (${selectedYear})` : ""}</h2>
            <button type="button" className="acad-link-btn" onClick={refresh}>
              <RefreshCw size={14} className={refreshing ? "is-spinning" : ""} /> Refresh
            </button>
          </div>

          <div className="acad-list">
            {loadingClasses ? (
              <SkeletonRows />
            ) : groupedClasses.length === 0 ? (
              <div className="acad-empty">
                No classes found{selectedYear ? ` for ${selectedYear}` : ""}. Use{" "}
                <strong>Manage Classes &amp; Subjects</strong> to create one.
              </div>
            ) : (
              groupedClasses.map((cls) => (
                <div className="acad-row" key={cls.id}>
                  <div className="acad-row-top">
                    <span className="acad-class-name">{cls.name}</span>
                    <span className="acad-badge">Section {cls.section}</span>
                  </div>

                  <div className="acad-tags">
                    {cls.subjects.length > 0 ? (
                      cls.subjects.map((sub) => (
                        <span className="acad-tag" key={sub}>
                          {sub}
                        </span>
                      ))
                    ) : (
                      <span className="acad-muted">No subjects assigned yet</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {!loadingClasses && (
            <Pagination
              page={classesPage}
              totalPages={classesTotalPages}
              total={classesTotalElements}
              pageSize={pageSize}
              onPageChange={setClassesPage}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </section>

        {/* Exams */}
        <section className="acad-card acad-panel">
          <div className="acad-panel-header">
            <h2>Upcoming Exams{selectedYear ? ` (${selectedYear})` : ""}</h2>
            <button type="button" className="acad-link-btn" onClick={refresh}>
              <RefreshCw size={14} className={refreshing ? "is-spinning" : ""} /> Refresh
            </button>
          </div>

          <div className="acad-list">
            {loadingExams ? (
              <SkeletonRows />
            ) : upcomingExams.length === 0 ? (
              <div className="acad-empty">
                No exams scheduled{selectedYear ? ` for ${selectedYear}` : ""}.
              </div>
            ) : (
              upcomingExams.map((exam) => (
                <div className="acad-row acad-exam" key={exam.id}>
                  <div className="acad-exam-info">
                    <span className="acad-exam-name">{exam.name}</span>
                    <span className="acad-muted">
                      {exam.className}
                      {exam.section ? ` - Sec ${exam.section}` : ""}
                    </span>
                  </div>
                  <span className="acad-exam-date">{formatDate(exam.startDate)}</span>
                </div>
              ))
            )}
          </div>

          {!loadingExams && (
            <Pagination
              page={examsPage}
              totalPages={examsTotalPages}
              total={examsTotalElements}
              pageSize={pageSize}
              onPageChange={setExamsPage}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </section>
      </div>
    </div>
  );
};

export default Academics;