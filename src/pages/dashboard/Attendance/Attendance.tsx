import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, CalendarDays, Check, ChevronDown, ClipboardCheck, LoaderCircle, RefreshCw, Send, UsersRound } from "lucide-react";
import api from "../../../api/axios";
import "./Attendance.css";

type Year = { id: number; name: string; active?: boolean };
type SchoolClass = { id: number; name: string; section: string; academicYear: string };
type Status = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";
type RosterStudent = { studentId: number; enrollmentId: number; admissionNumber: string; rollNumber: string; studentName: string; attendanceStatus: Status | null; attendanceSessionId: number | null; sessionStatus: "DRAFT" | "SUBMITTED" | "LOCKED" | null };
type Session = { id: number; status: "DRAFT" | "SUBMITTED" | "LOCKED"; attendance: { enrollmentId: number; status: Status; remarks?: string }[] };
type RosterRow = RosterStudent & { status: Status | ""; remarks: string };
const STATUSES: { value: Status; label: string; color: string }[] = [
  { value: "PRESENT", label: "Present", color: "present" }, { value: "ABSENT", label: "Absent", color: "absent" },
  { value: "LATE", label: "Late", color: "late" }, { value: "HALF_DAY", label: "Half day", color: "half" }, { value: "ON_LEAVE", label: "On leave", color: "leave" },
];
const listFrom = <T,>(value: any): T[] => Array.isArray(value) ? value : Array.isArray(value?.content) ? value.content : [];
const errorMessage = (error: any) => error?.response?.data?.message || "Something went wrong. Please try again.";
const localToday = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };

export default function Attendance() {
  const navigate = useNavigate();
  const [years, setYears] = useState<Year[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [yearId, setYearId] = useState("");
  const [className, setClassName] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(localToday);
  const [rows, setRows] = useState<RosterRow[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [month, setMonth] = useState(localToday().slice(0, 7));

  const classNames = useMemo(() => [...new Set(classes.filter(c => !yearId || c.academicYear === years.find(y => String(y.id) === yearId)?.name).map(c => c.name))], [classes, yearId, years]);
  const sections = useMemo(() => classes.filter(c => c.name === className && (!yearId || c.academicYear === years.find(y => String(y.id) === yearId)?.name)), [classes, className, yearId, years]);
  const selectedClass = sections.find(c => String(c.id) === sectionId);
  const canLoadRoster = Boolean(yearId && sectionId && date);
  const locked = session?.status === "LOCKED";
  const summary = rows.reduce((acc, row) => { if (row.status) acc[row.status]++; return acc; }, { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, ON_LEAVE: 0 } as Record<Status, number>);
  const hasUnmarked = rows.some(row => !row.status);

  useEffect(() => {
    let alive = true;
    Promise.all([api.get("/academic-years"), api.get("/classes", { params: { page: 0, size: 200 } })])
      .then(([yearRes, classRes]) => {
        if (!alive) return;
        const ys = listFrom<Year>(yearRes.data?.data);
        setYears(ys);
        setClasses(listFrom<SchoolClass>(classRes.data?.data));
        const preferred = ys.find(y => y.active) || ys[0];
        if (preferred) setYearId(String(preferred.id));
      })
      .catch(e => alive && setError(errorMessage(e)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  useEffect(() => { setSectionId(""); setRows([]); setSession(null); }, [className, yearId]);

  const loadRoster = async () => {
    if (!selectedClass || !yearId) return;
    setLoading(true); setError(""); setNotice("");
    try {
      const result = await api.get("/attendance/roster", { params: { academicYearId: Number(yearId), classId: selectedClass.id, sectionId: selectedClass.id, date } });
      const roster = listFrom<RosterStudent>(result.data?.data);
      const sessionId = roster.find(r => r.attendanceSessionId)?.attendanceSessionId;
      let existing: Session | null = null;
      if (sessionId) existing = (await api.get(`/attendance/sessions/${sessionId}`)).data?.data || null;
      setSession(existing);
      const statuses = new Map((existing?.attendance || []).map(a => [a.enrollmentId, a]));
      setRows(roster.map(student => {
        const saved = statuses.get(student.enrollmentId);
        return { ...student, status: saved?.status || student.attendanceStatus || "", remarks: saved?.remarks || "" };
      }));
      if (!roster.length) setNotice("No active enrollments were found for this section and academic year.");
    } catch (e) { setError(errorMessage(e)); setRows([]); setSession(null); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (canLoadRoster && selectedClass) void loadRoster(); /* roster is refreshed by the explicit filter action */ }, [sectionId]);

  const setRow = (enrollmentId: number, patch: Partial<RosterRow>) => setRows(current => current.map(row => row.enrollmentId === enrollmentId ? { ...row, ...patch } : row));
  const submit = async () => {
    if (!selectedClass || !yearId || !rows.length) return;
    if (hasUnmarked) { setError("Choose a status for every student before saving the register."); return; }
    if (session?.status === "SUBMITTED" && !correctionReason.trim()) { setError("A reason is required to correct a submitted register."); return; }
    setSaving(true); setError(""); setNotice("");
    const attendance = rows.map(row => ({ enrollmentId: row.enrollmentId, status: row.status as Status, remarks: row.remarks.trim() || null }));
    try {
      let result;
      if (!session) result = await api.post("/attendance/sessions", { academicYearId: Number(yearId), classId: selectedClass.id, sectionId: selectedClass.id, attendanceDate: date, attendance });
      else if (session.status === "DRAFT") result = await api.put(`/attendance/sessions/${session.id}`, { attendance });
      else if (session.status === "SUBMITTED") result = await api.post(`/attendance/sessions/${session.id}/corrections`, { attendance, reason: correctionReason.trim() });
      else return;
      const updated = result.data?.data;
      setSession(updated); setCorrectionReason("");
      if (!updated?.attendance) await loadRoster();
      setNotice(session?.status === "SUBMITTED" ? "Correction recorded in the audit log." : "Attendance register saved.");
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const submitRegister = async () => {
    if (!session) return;
    setSaving(true); setError("");
    try { const result = await api.post(`/attendance/sessions/${session.id}/submit`); setSession(result.data?.data); setNotice("Register submitted successfully."); }
    catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const isEditable = !locked && (session?.status === "DRAFT" || session?.status === "SUBMITTED" || !session);
  return <main className="attendance-page">
    <header className="attendance-heading">
      <div className="attendance-title-icon"><ClipboardCheck size={23} /></div>
      <div><p className="attendance-eyebrow">DAILY CLASSROOM TASK</p><h1>Take attendance</h1><p className="attendance-subtitle">Choose your class, then mark each student present or absent.</p></div>
      <div className="attendance-date-chip"><CalendarDays size={17} /><span>{date ? new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "Choose a date"}</span></div>
    </header>

    <div className="attendance-view-toggle" aria-label="Attendance views"><button className="active">Daily register</button><button onClick={() => navigate(`/dashboard/attendance/monthly?yearId=${yearId}&sectionId=${sectionId}&month=${month}`)}>Monthly class view <ArrowRight size={14} /></button></div>

    <section className="attendance-filters">
      <div className="attendance-filter-label"><span><b>1</b> Choose a class and date</span><small>Pick the class register you are taking today.</small></div>
      <div className="attendance-filter-grid">
        <label><span>Academic year</span><div className="attendance-select-wrap"><select value={yearId} onChange={e => setYearId(e.target.value)} disabled={loading}><option value="">Select academic year</option>{years.map(y => <option key={y.id} value={y.id}>{y.name}{y.active ? " · Current" : ""}</option>)}</select><ChevronDown size={16} /></div></label>
        <label><span>Class</span><div className="attendance-select-wrap"><select value={className} onChange={e => setClassName(e.target.value)} disabled={!yearId}><option value="">Choose class</option>{classNames.map(name => <option key={name} value={name}>{name}</option>)}</select><ChevronDown size={16} /></div></label>
        <label><span>Section</span><div className="attendance-select-wrap"><select value={sectionId} onChange={e => setSectionId(e.target.value)} disabled={!className}><option value="">Choose section</option>{sections.map(c => <option key={c.id} value={c.id}>{c.section}</option>)}</select><ChevronDown size={16} /></div></label>
        <label><span>Attendance date</span><div className="attendance-date-input"><CalendarDays size={16} /><input type="date" value={date} onChange={e => setDate(e.target.value)} /></div></label>
      </div>
      <div className="attendance-filter-footer"><span>{selectedClass ? <><strong>Class {selectedClass.name}</strong><i>·</i> Section {selectedClass.section}</> : "Choose a class and section to continue."}</span><button className="attendance-load-btn" onClick={() => void loadRoster()} disabled={!canLoadRoster || loading}><RefreshCw size={15} className={loading && canLoadRoster ? "attendance-spin" : ""} /> Show student list <ArrowRight size={15} /></button></div>
    </section>

    {error && <div className="attendance-alert error"><AlertCircle size={17} /><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss">×</button></div>}
    {notice && <div className="attendance-alert success"><Check size={17} /><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}

    {canLoadRoster && <>
      <section className="attendance-summary">
        <div className="attendance-roster-count"><div className="count-icon"><ClipboardCheck size={18} /></div><div><strong>{rows.length}</strong><span>Students on roster</span></div></div>
        {STATUSES.map(item => <div className="attendance-stat" key={item.value}><i className={`stat-dot ${item.color}`} /><span>{item.label}</span><strong>{summary[item.value]}</strong></div>)}
        <div className={`session-pill ${session?.status?.toLowerCase() || "new"}`}><span />{session?.status || "NEW REGISTER"}</div>
      </section>

      <section className="attendance-register">
        <div className="attendance-register-top"><div><h2><b>2</b> Mark your students</h2><p>{selectedClass ? `${rows.length} students in Class ${selectedClass.name}, Section ${selectedClass.section}` : "Your student list will appear here"}</p></div>{rows.length > 0 && isEditable && <button className="attendance-bulk-btn" onClick={() => setRows(current => current.map(row => ({ ...row, status: "PRESENT" })))}><UsersRound size={16} /> Mark everyone present</button>}</div>
        {loading ? <div className="attendance-empty"><LoaderCircle className="attendance-spin" size={25} /><span>Loading roster…</span></div> : !rows.length ? <div className="attendance-empty"><div className="empty-mark"><ClipboardCheck size={22} /></div><strong>{notice || "No roster loaded yet"}</strong><span>Choose the register filters above to continue.</span></div> : <>
          <div className="attendance-table-scroll"><table className="attendance-table"><thead><tr><th className="student-col">STUDENT</th><th>ROLL NO.</th><th className="status-col">MARK AS</th><th className="remarks-col">NOTE <small>OPTIONAL</small></th></tr></thead><tbody>{rows.map((row, index) => <tr key={row.enrollmentId}><td><div className="student-name-cell"><span className="student-index">{String(index + 1).padStart(2, "0")}</span><span className="student-avatar">{row.studentName.split(" ").map(s => s[0]).slice(0, 2).join("").toUpperCase()}</span><strong>{row.studentName}</strong></div></td><td><span className="table-mono">{row.rollNumber || row.admissionNumber || "—"}</span></td><td><div className="status-select-wrap"><span className={`status-indicator ${row.status ? row.status.toLowerCase() : "unmarked"}`} /><select aria-label={`Attendance for ${row.studentName}`} value={row.status} disabled={!isEditable} onChange={e => setRow(row.enrollmentId, { status: e.target.value as Status | "" })}><option value="">Choose status</option>{STATUSES.map(s => <option value={s.value} key={s.value}>{s.label}</option>)}</select><ChevronDown size={14} /></div></td><td><input className="remarks-input" value={row.remarks} disabled={!isEditable} placeholder="Add a note if needed" onChange={e => setRow(row.enrollmentId, { remarks: e.target.value })} /></td></tr>)}</tbody></table></div>
          {session?.status === "SUBMITTED" && <div className="correction-reason"><label htmlFor="correction-reason">Correction reason</label><input id="correction-reason" value={correctionReason} onChange={e => setCorrectionReason(e.target.value)} placeholder="Explain why this submitted register is being corrected" /> <small>Required for audit</small></div>}
          <footer className="attendance-register-footer"><span>{session?.status === "SUBMITTED" ? "Submitted registers need a reason for every correction." : session?.status === "LOCKED" ? "This register is locked." : hasUnmarked ? `${rows.filter(r => r.status).length} of ${rows.length} students marked` : "All students have an attendance status."}</span><div>{session?.status === "DRAFT" && <button className="attendance-secondary-btn" disabled={saving || hasUnmarked} onClick={() => void submitRegister()}><Send size={15} /> Submit register</button>}{session?.status !== "LOCKED" && <button className="attendance-save-btn" disabled={saving || hasUnmarked || !rows.length || (session?.status === "SUBMITTED" && !correctionReason.trim())} onClick={() => void submit()}>{saving ? <LoaderCircle size={16} className="attendance-spin" /> : session?.status === "SUBMITTED" ? <RefreshCw size={15} /> : <Check size={16} />} {session?.status === "SUBMITTED" ? "Save correction" : session ? "Save changes" : "Save register"}</button>}</div></footer>
        </>}
      </section>
      <p className="attendance-footnote">Unmarked students remain unmarked. Saving this register records only the attendance statuses you select.</p>
    </>}
  </main>;
}
