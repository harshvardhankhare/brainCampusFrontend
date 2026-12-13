import { useSelector } from "react-redux";
import { BookOpen, CalendarDays, GraduationCap, Mail, MapPin, UserRound } from "lucide-react";
import "../StudentPages.css";

const StudentProfile = () => {
  const { user, studentDetails, studentDetailsLoading, studentDetailsError } = useSelector((state: any) => state.auth);
  const profile = studentDetails || user?.student || user || {};
  const displayName = [profile.firstName, profile.lastName].filter(Boolean).join(" ") || profile.name || "Student";
  const initials = displayName.split(/\s+/).map((part: string) => part[0]).join("").slice(0, 2).toUpperCase();
  const fields = [
    { label: "Email address", value: profile.email, icon: Mail },
    { label: "Phone", value: profile.phone, icon: UserRound },
    { label: "Date of birth", value: profile.dateOfBirth, icon: CalendarDays },
    { label: "Home address", value: profile.address, icon: MapPin },
    { label: "Parent / guardian", value: profile.parentName, icon: UserRound },
    { label: "Guardian phone", value: profile.parentPhone, icon: Mail },
    { label: "Class", value: profile.className, icon: BookOpen },
    { label: "Section", value: profile.section, icon: GraduationCap },
    { label: "Academic year", value: profile.academicYear, icon: CalendarDays },
    { label: "School code", value: profile.schoolCode, icon: MapPin },
    { label: "Student ID", value: profile.roleNumber, icon: GraduationCap },
  ];

  return (
    <div className="student-page">
      <div className="student-page-header"><span className="student-kicker">YOUR DETAILS</span><h1>My profile</h1><p>Your student information at a glance.</p></div>
      <section className="student-profile-card">
        <div className="student-profile-banner" />
        <div className="student-profile-main"><div className="student-profile-avatar">{initials}</div><div><h2>{displayName}</h2><p>{profile.roleNumber || "Student"}</p></div><span className={`student-status ${profile.active === false ? "inactive" : ""}`}><i /> {profile.active === false ? "Inactive account" : "Active account"}</span></div>
        {studentDetailsLoading && <div className="student-profile-message">Loading your student details…</div>}
        {studentDetailsError && <div className="student-profile-message student-profile-error" role="alert">{studentDetailsError}</div>}
        <div className="student-profile-fields">{fields.map(({ label, value, icon: Icon }) => <div className="student-profile-field" key={label}><span className="student-field-icon"><Icon size={17} /></span><div><span>{label}</span><strong>{value || "Not added yet"}</strong></div></div>)}</div>
      </section>
      <div className="student-profile-hint">Need to update any of these details? Please contact your school office.</div>
    </div>
  );
};

export default StudentProfile;
