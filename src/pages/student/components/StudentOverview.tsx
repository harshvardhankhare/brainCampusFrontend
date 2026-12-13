import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowRight, BookOpen, CreditCard, GraduationCap, UserRound } from "lucide-react";
import "../StudentPages.css";

const greetingName = (user: any) => user?.firstName || user?.name?.split(" ")?.[0] || "there";

const StudentOverview = () => {
  const { user, studentDetails } = useSelector((state: any) => state.auth);
  const student = studentDetails || user?.student || user;
  const name = greetingName(student);
  const details = [student?.className && `Class ${student.className}`, student?.section && `Section ${student.section}`, student?.academicYear].filter(Boolean);

  return (
    <div className="student-page">
      <section className="student-welcome">
        <div className="student-welcome-copy">
          <span className="student-kicker">YOUR STUDENT SPACE</span>
          <h1>Good to see you, {name} <span aria-hidden="true">✦</span></h1>
          <p>Everything you need for your school day, all together.</p>
          {details.length > 0 && <div className="student-tags">{details.map((detail) => <span key={detail}>{detail}</span>)}</div>}
        </div>
        <div className="student-welcome-art" aria-hidden="true"><div className="art-sun" /><div className="art-book"><BookOpen size={44} /></div><div className="art-star">✦</div></div>
      </section>

      <div className="student-section-heading"><div><span className="student-kicker">QUICK ACCESS</span><h2>Your essentials</h2></div></div>
      <section className="student-quick-grid">
        <Link className="student-quick-card profile-quick" to="/student-dashboard/profile">
          <span className="student-quick-icon"><UserRound size={21} /></span><span className="student-quick-label">MY PROFILE</span><strong>Keep your details close</strong><span className="student-quick-action">View profile <ArrowRight size={16} /></span>
        </Link>
        <Link className="student-quick-card fees-quick" to="/student-dashboard/fees">
          <span className="student-quick-icon"><CreditCard size={21} /></span><span className="student-quick-label">SCHOOL FEES</span><strong>Stay on top of fee updates</strong><span className="student-quick-action">View fee details <ArrowRight size={16} /></span>
        </Link>
      </section>

      <section className="student-note-card">
        <span className="student-note-icon"><GraduationCap size={21} /></span>
        <div><strong>Your campus journey starts here</strong><p>Your profile and school fee information will appear here as they become available.</p></div>
      </section>
    </div>
  );
};

export default StudentOverview;
