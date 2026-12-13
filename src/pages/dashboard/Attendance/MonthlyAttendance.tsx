import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronDown, LoaderCircle, Maximize2, Minimize2, RefreshCw } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../../api/axios";
import "./MonthlyAttendance.css";

type Year = { id: number; name: string; active?: boolean };
type SchoolClass = { id: number; name: string; section: string; academicYear: string };
type Status = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";
type RosterStudent = { enrollmentId: number; studentName: string; rollNumber: string; admissionNumber: string };
type Session = { id: number; attendanceDate: string; status: string; attendance: { enrollmentId: number; status: Status }[] };
const STATUS_DETAILS: Record<Status, { short: string; label: string; className: string }> = {
  PRESENT: { short: "P", label: "Present", className: "present" },
  ABSENT: { short: "A", label: "Absent", className: "absent" },
  LATE: { short: "L", label: "Late", className: "late" },
  HALF_DAY: { short: "½", label: "Half day", className: "half-day" },
  ON_LEAVE: { short: "LV", label: "On leave", className: "on-leave" },
};
const asList = <T,>(value: any): T[] => Array.isArray(value) ? value : Array.isArray(value?.content) ? value.content : [];
const messageFrom = (error: any) => error?.response?.data?.message || "Could not load the monthly register. Please try again.";

export default function MonthlyAttendance() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [years, setYears] = useState<Year[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [yearId, setYearId] = useState(searchParams.get("yearId") || "");
  const [className, setClassName] = useState("");
  const [sectionId, setSectionId] = useState(searchParams.get("sectionId") || "");
  const [month, setMonth] = useState(searchParams.get("month") || new Date().toLocaleDateString("en-CA").slice(0, 7));
  const [students, setStudents] = useState<RosterStudent[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loadingSetup, setLoadingSetup] = useState(true);
  const [loadingRegister, setLoadingRegister] = useState(false);
  const [error, setError] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const registerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === registerRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === registerRef.current) await document.exitFullscreen();
      else if (registerRef.current?.requestFullscreen) await registerRef.current.requestFullscreen();
      else setError("Full screen is not supported by this browser.");
    } catch { setError("Could not change full screen mode. Check your browser permissions and try again."); }
  };

  useEffect(() => {
    let active = true;
    Promise.all([api.get("/academic-years"), api.get("/classes", { params: { page: 0, size: 200 } })])
      .then(([yearsResult, classesResult]) => {
        if (!active) return;
        const loadedYears = asList<Year>(yearsResult.data?.data);
        setYears(loadedYears);
        const loadedClasses = asList<SchoolClass>(classesResult.data?.data);
        setClasses(loadedClasses);
        const requestedSection = searchParams.get("sectionId");
        const requestedClass = loadedClasses.find(item => String(item.id) === requestedSection);
        if (requestedClass) setClassName(requestedClass.name);
        if (!searchParams.get("yearId")) {
          const current = loadedYears.find(year => year.active) || loadedYears[0];
          if (current) setYearId(String(current.id));
        }
      })
      .catch(error => active && setError(messageFrom(error)))
      .finally(() => active && setLoadingSetup(false));
    return () => { active = false; };
  }, [searchParams]);

  const academicYear = years.find(year => String(year.id) === yearId);
  const yearClasses = useMemo(() => classes.filter(item => !academicYear || item.academicYear === academicYear.name), [classes, academicYear]);
  const classNames = useMemo(() => [...new Set(yearClasses.map(item => item.name))], [yearClasses]);
  const sections = yearClasses.filter(item => item.name === className);
  const selectedClass = sections.find(item => String(item.id) === sectionId);
  const days = useMemo(() => {
    if (!/^\d{4}-\d{2}$/.test(month)) return [];
    const [year, monthNumber] = month.split("-").map(Number);
    return Array.from({ length: new Date(year, monthNumber, 0).getDate() }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
  }, [month]);

  const loadMonth = useCallback(async () => {
    if (!selectedClass || !yearId || !days.length) return;
    setLoadingRegister(true); setError("");
    try {
      const [rosterResult, sessionResult] = await Promise.all([
        api.get("/attendance/roster", { params: { academicYearId: Number(yearId), classId: selectedClass.id, sectionId: selectedClass.id, date: days[0] } }),
        api.get("/attendance/sessions", { params: { academicYearId: Number(yearId), classId: selectedClass.id, sectionId: selectedClass.id, dateFrom: days[0], dateTo: days[days.length - 1] } }),
      ]);
      setStudents(asList<RosterStudent>(rosterResult.data?.data));
      setSessions(asList<Session>(sessionResult.data?.data));
    } catch (error) {
      setStudents([]); setSessions([]); setError(messageFrom(error));
    } finally { setLoadingRegister(false); }
  }, [days, selectedClass, yearId]);

  useEffect(() => {
    if (selectedClass && yearId && !loadingSetup) void loadMonth();
    else { setStudents([]); setSessions([]); }
  }, [selectedClass, yearId, month, loadingSetup, loadMonth]);

  const marks = useMemo(() => {
    const index = new Map<string, Status>();
    sessions.forEach(session => session.attendance.forEach(entry => index.set(`${entry.enrollmentId}:${session.attendanceDate}`, entry.status)));
    return index;
  }, [sessions]);
  const classDates = new Set(sessions.map(session => session.attendanceDate));
  const titleMonth = month && /^\d{4}-\d{2}$/.test(month) ? new Date(`${month}-01T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : "Monthly attendance";

  return <main className="monthly-attendance-page">
    <button className="monthly-back-button" onClick={() => navigate("/dashboard/attendance")}><ArrowLeft size={17} /> Back to daily attendance</button>
    <header className="monthly-page-header">
      <div className="monthly-header-icon"><CalendarDays size={25} /></div>
      <div className="monthly-header-copy">
        <p className="monthly-eyebrow">CLASS ATTENDANCE OVERVIEW</p>
        <h1>{selectedClass ? `Class ${selectedClass.name}` : "Monthly attendance"}</h1>
        <div className="monthly-header-meta"><span>Section <strong>{selectedClass?.section || "Select section"}</strong></span><i /><span>Academic year <strong>{academicYear?.name || "Select year"}</strong></span><i /><span>{titleMonth}</span></div>
      </div>
      {selectedClass && <div className="monthly-student-count"><strong>{students.length}</strong><span>students</span></div>}
    </header>
    <section className="monthly-filter-card">
      <div className="monthly-filter-heading"><div><strong>Choose a class register</strong><span>Set the month and section you want to review.</span></div><button onClick={() => void loadMonth()} disabled={!selectedClass || loadingRegister}><RefreshCw size={15} className={loadingRegister ? "monthly-spin" : ""} /> Refresh</button></div>
      <div className="monthly-filter-grid">
        <label><span>Academic year</span><div className="monthly-select"><select value={yearId} onChange={event => { setYearId(event.target.value); setClassName(""); setSectionId(""); }} disabled={loadingSetup}><option value="">Choose academic year</option>{years.map(year => <option value={year.id} key={year.id}>{year.name}</option>)}</select><ChevronDown size={16} /></div></label>
        <label><span>Class</span><div className="monthly-select"><select value={className} onChange={event => { setClassName(event.target.value); setSectionId(""); }} disabled={!yearId}><option value="">Choose class</option>{classNames.map(name => <option value={name} key={name}>{name}</option>)}</select><ChevronDown size={16} /></div></label>
        <label><span>Section</span><div className="monthly-select"><select value={sectionId} onChange={event => setSectionId(event.target.value)} disabled={!className}><option value="">Choose section</option>{sections.map(item => <option key={item.id} value={item.id}>{item.section}</option>)}</select><ChevronDown size={16} /></div></label>
        <label><span>Month</span><div className="monthly-date"><CalendarDays size={16} /><input type="month" value={month} onChange={event => setMonth(event.target.value)} /></div></label>
      </div>
    </section>
    {error && <div className="monthly-error" role="alert">{error}</div>}
    <section className="monthly-register-card" ref={registerRef}>
      <div className="monthly-register-title"><div><h2>{selectedClass ? `Class ${selectedClass.name} · Section ${selectedClass.section}` : "Class register"}</h2><p>{titleMonth} <span>·</span> {classDates.size} attendance {classDates.size === 1 ? "day" : "days"} recorded</p></div><div className="monthly-register-actions"><span className="monthly-roster-count">{students.length} students</span><button className="monthly-fullscreen-button" type="button" onClick={() => void toggleFullscreen()} aria-label={isFullscreen ? "Exit full screen attendance register" : "Show attendance register in full screen"} title={isFullscreen ? "Exit full screen" : "Show in full screen"}>{isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}<span>{isFullscreen ? "Exit full screen" : "Full screen"}</span></button></div></div>
      {loadingRegister ? <div className="monthly-state"><LoaderCircle size={25} className="monthly-spin" /><span>Loading class attendance…</span></div> : !selectedClass ? <div className="monthly-state"><CalendarDays size={27} /><strong>Choose a class and section</strong><span>The monthly attendance grid will appear here.</span></div> : !students.length ? <div className="monthly-state"><strong>No enrolled students found</strong><span>There are no active enrollments in this section for the selected academic year.</span></div> : <>
        <div className="monthly-grid-scroll"><table className="monthly-grid"><thead><tr><th className="monthly-student-head">STUDENT</th>{days.map(day => <th key={day} title={new Date(`${day}T12:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}>{Number(day.slice(-2))}</th>)}</tr></thead><tbody>{students.map((student, index) => <tr key={student.enrollmentId}><th scope="row" className="monthly-student-cell"><span className="monthly-row-num">{index + 1}</span><span className="monthly-avatar">{student.studentName.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase()}</span><span className="monthly-student-text"><strong>{student.studentName}</strong><small>Roll no. {student.rollNumber || student.admissionNumber || "—"}</small></span></th>{days.map(day => { const status = marks.get(`${student.enrollmentId}:${day}`); const detail = status ? STATUS_DETAILS[status] : null; return <td key={day}><span className={`monthly-mark ${detail?.className || "unmarked"}`} title={detail ? `${day}: ${detail.label}` : `${day}: No attendance recorded`}>{detail?.short || ""}</span></td>; })}</tr>)}</tbody></table></div>
        <footer className="monthly-legend">{Object.values(STATUS_DETAILS).map(status => <span key={status.label}><i className={`monthly-legend-dot ${status.className}`} />{status.label}</span>)}<span><i className="monthly-legend-dot unmarked" />No attendance recorded</span><small>Blank cells are not counted as absences.</small></footer>
      </>}
    </section>
  </main>;
}
