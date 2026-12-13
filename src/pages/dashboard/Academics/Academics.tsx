import React, { useEffect, useState, useMemo, ChangeEvent, FormEvent } from "react";
import {
  FaBookOpen,
  FaUsers,
  FaChalkboardTeacher,
  FaCalendarAlt,
  FaPlus,
  FaEye,
  FaTimes,
  FaChevronLeft,
  FaChevronRight,
  FaUserGraduate,
  FaLink,
} from "react-icons/fa";
import api from "../../../api/axios";
import "./Academics.css";
import { useNavigate } from "react-router-dom";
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

const getPageItems = <T,>(payload: any): T[] =>
  Array.isArray(payload) ? payload : Array.isArray(payload?.content) ? payload.content : [];

const getCount = (counts: any, ...keys: string[]) => {
  const value = keys.map((key) => counts?.[key]).find((item) => item !== undefined && item !== null);
  return Number(value) || 0;
};

const Academics: React.FC = () => {
  const [pageSize, setPageSize] = useState(10);
  const navigate = useNavigate();
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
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

  const [loading, setLoading] = useState<boolean>(true);
  const [showAddClassModal, setShowAddClassModal] = useState<boolean>(false);
  const [showAddSubjectModal, setShowAddSubjectModal] = useState<boolean>(false);
  const [submittingModal, setSubmittingModal] = useState<boolean>(false);
  const [classForm, setClassForm] = useState({
    name: "",
    section: "",
  });

  const [subjectForm, setSubjectForm] = useState({
    name: "",
    code: "",
  });
  useEffect(() => {
    const fetchYears = async () => {
      try {
        const response = await api.get("/academic-years");
        const yearsList: AcademicYear[] = response.data.data || [];
        setAcademicYears(yearsList);

        if (yearsList.length > 0) {
          const activeYear = yearsList.find((y) => y.active) || yearsList[0];
          setSelectedYear(activeYear.name);
        }
      } catch (err) {
        console.error("Failed to fetch academic years:", err);
      }
    };

    fetchYears();
  }, []);
  const fetchAcademicsData = async () => {
    try {
      setLoading(true);

      const [
        classesRes,
        classSubjectsRes,
        examsRes,
      ] = await Promise.all([
        api.get("/classes", { params: { academicYear: selectedYear || undefined, page: classesPage, size: pageSize } }),
        api.get("/class-subjects"),
        api.get("/exams", { params: { academicYear: selectedYear || undefined, page: examsPage, size: pageSize } }),
      ]);
      const classesData = classesRes.data.data || {};
      const examsData = examsRes.data.data || {};
      const classesItems = getPageItems<SchoolClass>(classesData);
      const examsItems = getPageItems<Exam>(examsData);
      const classSubjectItems = getPageItems<ClassSubject>(classSubjectsRes.data.data);
      setClasses(classesItems);
      setClassesTotalPages(classesData.totalPages ?? (classesItems.length ? 1 : 0));
      setClassesTotalElements(classesData.totalElements ?? classesItems.length);
      setClassSubjects(classSubjectItems);
      setExams(examsItems);
      setExamsTotalPages(examsData.totalPages ?? (examsItems.length ? 1 : 0));
      setExamsTotalElements(examsData.totalElements ?? examsItems.length);
    } catch (err) {
      console.error("Failed to load academics data:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDashboardCounts = async () => {
    try {
      const response = await api.get("/management/dashboard/counts");
      setDashboardCounts(response.data.data || {});
    } catch (err) {
      console.error("Failed to load dashboard counts:", err);
    }
  };

  useEffect(() => {
    fetchAcademicsData();
  }, [selectedYear, classesPage, examsPage, pageSize]);
  useEffect(() => {
    fetchDashboardCounts();
  }, []);
  const filteredClasses = useMemo(() => {
    return classes.filter(
      (c) => !selectedYear || c.academicYear === selectedYear
    );
  }, [classes, selectedYear]);
  const groupedClasses = useMemo<GroupedClass[]>(() => {
    return filteredClasses.map((cls) => {
      const assignedSubjects = classSubjects.filter((cs) =>
        String(cs.classId) === String(cls.id) ||
        (cs.className === cls.name && cs.section === cls.section && (!selectedYear || cs.academicYear === selectedYear))
      );
      return {
        id: cls.id,
        name: cls.name,
        section: cls.section,
        subjects: Array.from(new Set(assignedSubjects.map((cs) => cs.subjectName))).sort(),
      };
    });
  }, [filteredClasses, classSubjects, selectedYear]);
  const upcomingExams = useMemo(() => {
    return exams
      .filter((exam) => !selectedYear || exam.academicYear === selectedYear)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  }, [exams, selectedYear]);
  const stats = useMemo(() => [
    {
      label: "Total Students",
      value: getCount(dashboardCounts, "students", "studentCount", "totalStudents"),
      icon: FaUserGraduate,
      color: "#0ea5e9",
    },
    {
      label: "Total Teachers",
      value: getCount(dashboardCounts, "teachers", "teacherCount", "totalTeachers"),
      icon: FaUsers,
      color: "#f59e0b",
    },
    {
      label: "Total Classes",
      value: getCount(dashboardCounts, "classes", "classCount", "totalClasses"),
      icon: FaBookOpen,
      color: "#6366f1",
    },
    {
      label: "Total Subjects",
      value: getCount(dashboardCounts, "subjects", "subjectCount", "totalSubjects"),
      icon: FaChalkboardTeacher,
      color: "#8b5cf6",
    },
    {
      label: "Total Exams",
      value: getCount(dashboardCounts, "exams", "examCount", "totalExams"),
      icon: FaCalendarAlt,
      color: "#10b981",
    },
    {
      label: "Class-Subject Assignments",
      value: getCount(dashboardCounts, "classSubjectAssignments", "classSubjectCount", "classSubjects", "assignments", "totalClassSubjectAssignments", "totalAssignments"),
      icon: FaLink,
      color: "#ec4899",
    },
  ], [dashboardCounts]);
  const classPageCount = classesTotalPages;
  const examPageCount = examsTotalPages;
  const visibleClasses = groupedClasses;
  const visibleExams = upcomingExams;
  useEffect(() => { setClassesPage(0); setExamsPage(0); }, [selectedYear]);
  const getPageNumbers = (page: number, totalPages: number) => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i);
    const pages: (number | string)[] = [0];
    if (page > 2) pages.push("...");
    for (let i = Math.max(1, page - 1); i <= Math.min(totalPages - 2, page + 1); i++) pages.push(i);
    if (page < totalPages - 3) pages.push("...");
    pages.push(totalPages - 1);
    return pages;
  };
  const renderPagination = (page: number, totalPages: number, total: number, setPage: (page: number) => void) => total > 0 && <div className="academic-pagination">
    <span>Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} of {total}</span>
    <label>Rows per page: <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setClassesPage(0); setExamsPage(0); }}>{[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}</select></label>
    {totalPages > 1 && <div className="pagination-controls">
      <button onClick={() => setPage(0)} disabled={page === 0} aria-label="First page">«</button>
      <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} aria-label="Previous page"><FaChevronLeft /></button>
      {getPageNumbers(page, totalPages).map((number, index) => number === "..." ? <span key={`ellipsis-${index}`}>…</span> : <button key={number} className={page === number ? "active" : ""} onClick={() => setPage(number as number)} aria-current={page === number ? "page" : undefined}>{(number as number) + 1}</button>)}
      <button onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1} aria-label="Next page"><FaChevronRight /></button>
      <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} aria-label="Last page">»</button>
    </div>}
  </div>;
  const handleYearChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedYear(e.target.value);
  };
  const handleAddClassSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!selectedYear) {
      alert("Please select an academic year first.");
      return;
    }

    try {
      setSubmittingModal(true);
      await api.post("/classes", {
        name: classForm.name.trim(),
        section: classForm.section.trim(),
        academicYear: selectedYear,
      });

      alert(`Class ${classForm.name} (${classForm.section}) created successfully!`);
      setShowAddClassModal(false);
      setClassForm({ name: "", section: "" });
      setClassesPage(0);
      fetchAcademicsData();
      fetchDashboardCounts();
    } catch (err: any) {
      console.error("Failed to create class:", err);
      alert(err.response?.data?.message || "Failed to create class.");
    } finally {
      setSubmittingModal(false);
    }
  };
  const handleAddSubjectSubmit = async (e: FormEvent) => {
    e.preventDefault();

    try {
      setSubmittingModal(true);
      await api.post("/subjects", {
        name: subjectForm.name.trim(),
        code: subjectForm.code.trim().toUpperCase(),
      });

      alert(`Subject "${subjectForm.name}" created successfully!`);
      setShowAddSubjectModal(false);
      setSubjectForm({ name: "", code: "" });
      fetchDashboardCounts();
    } catch (err: any) {
      console.error("Failed to create subject:", err);
      alert(err.response?.data?.message || "Failed to create subject.");
    } finally {
      setSubmittingModal(false);
    }
  };

  return (
    <div className="academics-page">
      {/* Header */}
      <div className="academics-header">
        <div className="header-left">
          <h1 className="academics-title">Academics</h1>
          <div className="year-selector">
            <label htmlFor="academic-year">Academic Year:</label>
            <select
              id="academic-year"
              value={selectedYear}
              onChange={handleYearChange}
              disabled={loading || academicYears.length === 0}
            >
              {academicYears.length === 0 ? (
                <option value="">Loading...</option>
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

        <div className="header-actions">
        <button
        className="student-add-btn"
        onClick={() => navigate("/dashboard/academics/setup")}
        >
        <FaPlus size={14}  /> Manage Classes & Subjects
        </button>

        </div>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        {stats.map((stat, idx) => (
          <div className="stat-card" key={idx}>
            <div
              className="stat-icon"
              style={{
                backgroundColor: stat.color + "20",
                color: stat.color,
              }}
            >
              <stat.icon />
            </div>
            <div className="stat-info">
              <span className="stat-value">
                {loading ? "..." : stat.value}
              </span>
              <span className="stat-label">{stat.label}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Two-column layout: Classes & Exams */}
      <div className="academics-grid">
        {/* Class & Subject List */}
        <div className="class-list-wrapper">
          <div className="section-header">
            <h2>Classes & Subjects ({selectedYear})</h2>
            <button
              className="view-all-btn"
              onClick={fetchAcademicsData}
              title="Refresh"
            >
              Refresh <FaEye />
            </button>
          </div>

          <div className="class-accordion">
            {loading ? (
              <p style={{ padding: "1rem", color: "#666" }}>Loading classes...</p>
            ) : groupedClasses.length === 0 ? (
              <p style={{ padding: "1rem", color: "#888" }}>
                No classes found for {selectedYear}. Click <strong>Add Class</strong> to create one.
              </p>
            ) : (
              visibleClasses.map((cls) => (
                <div className="class-item" key={cls.id}>
                  <div className="class-header">
                    <span className="class-name">{cls.name}</span>
                    <span className="section-badge">
                      Section {cls.section}
                    </span>
                  </div>

                  <div className="subject-tags">
                    {cls.subjects.length > 0 ? (
                      cls.subjects.map((sub, i) => (
                        <span className="subject-tag" key={i}>
                          {sub}
                        </span>
                      ))
                    ) : (
                      <span
                        style={{
                          fontSize: "0.85rem",
                          color: "#999",
                          fontStyle: "italic",
                        }}
                      >
                        No subjects assigned yet
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          {!loading && renderPagination(classesPage, classPageCount, classesTotalElements, setClassesPage)}
        </div>
        <div className="exam-list-wrapper">
          <div className="section-header">
            <h2>Upcoming Exams ({selectedYear})</h2>
            <button
              className="view-all-btn"
              onClick={fetchAcademicsData}
              title="Refresh"
            >
              Refresh <FaEye />
            </button>
          </div>

          <div className="exam-list">
            {loading ? (
              <p style={{ padding: "1rem", color: "#666" }}>Loading exams...</p>
            ) : upcomingExams.length === 0 ? (
              <p style={{ padding: "1rem", color: "#888" }}>
                No exams scheduled for {selectedYear}.
              </p>
            ) : (
              visibleExams.map((exam, idx) => (
                <div className="exam-item" key={idx}>
                  <div className="exam-info">
                    <span className="exam-name">{exam.name}</span>
                    <span className="exam-class">
                      {exam.className}
                      {exam.section ? ` - Sec ${exam.section}` : ""}
                    </span>
                  </div>
                  <span className="exam-date">{exam.startDate}</span>
                </div>
              ))
            )}
          </div>
          {!loading && renderPagination(examsPage, examPageCount, examsTotalElements, setExamsPage)}
        </div>
      </div>
      {showAddClassModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowAddClassModal(false)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Class</h2>
              <button
                className="modal-close-btn"
                onClick={() => setShowAddClassModal(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleAddClassSubmit} className="modal-form">
              <div className="form-group">
                <label>Academic Year</label>
                <input type="text" value={selectedYear} disabled />
              </div>

              <div className="form-group">
                <label>Class Name</label>
                <input
                  type="text"
                  placeholder="e.g., Class 10 or Grade 5"
                  value={classForm.name}
                  onChange={(e) =>
                    setClassForm({ ...classForm, name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Section</label>
                <input
                  type="text"
                  placeholder="e.g., A, B, or C"
                  value={classForm.section}
                  onChange={(e) =>
                    setClassForm({ ...classForm, section: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setShowAddClassModal(false)}
                  disabled={submittingModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="submit-btn"
                  disabled={submittingModal}
                >
                  {submittingModal ? "Creating..." : "Create Class"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showAddSubjectModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowAddSubjectModal(false)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Subject</h2>
              <button
                className="modal-close-btn"
                onClick={() => setShowAddSubjectModal(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleAddSubjectSubmit} className="modal-form">
              <div className="form-group">
                <label>Subject Name</label>
                <input
                  type="text"
                  placeholder="e.g., Mathematics, Physics"
                  value={subjectForm.name}
                  onChange={(e) =>
                    setSubjectForm({ ...subjectForm, name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Subject Code</label>
                <input
                  type="text"
                  placeholder="e.g., MATH101, PHY201"
                  value={subjectForm.code}
                  onChange={(e) =>
                    setSubjectForm({ ...subjectForm, code: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setShowAddSubjectModal(false)}
                  disabled={submittingModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="submit-btn"
                  disabled={submittingModal}
                >
                  {submittingModal ? "Creating..." : "Create Subject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Academics;
