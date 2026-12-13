import { NavLink } from "react-router-dom";
import { useSelector } from "react-redux";
import { X } from "lucide-react";
import { sidebarItems } from "./sideBarData";
import "./sideBar.css";

interface SidebarProps {
  onToggle: () => void;
  onNavigate?: () => void;
}

// "SCHOOL_ADMIN" -> "school admin" (CSS capitalizes it)
const formatRole = (role?: string) =>
  role ? String(role).replace(/_/g, " ").toLowerCase() : "";

const Sidebar = ({ onToggle, onNavigate }: SidebarProps) => {
  const { user } = useSelector((state: any) => state.auth); // swap `any` for your RootState

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "User";
  const initials =
    `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase() || "U";

  return (
    <aside className="sidebar">
      {/* Header */}
      <div className="sidebar-header">
        <div className="logo">
          <div className="logo-icon">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              {/* ... your SVG logo ... */}
            </svg>
          </div>
          <span className="logo-text">BrainCampus</span>
        </div>

        <button
          type="button"
          className="toggle-btn"
          onClick={onToggle}
          aria-label="Close sidebar"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="menu" aria-label="Main navigation">
        {sidebarItems.map((item) => {
          const Icon = item.icon;

          // An item must match exactly if other items live under its path
          // (e.g. "/dashboard" vs "/dashboard/students")
          const end = sidebarItems.some(
            (other) => other.path !== item.path && other.path.startsWith(`${item.path}/`)
          );

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}
            >
              <Icon size={20} className="menu-icon" aria-hidden="true" />
              <span className="menu-label">{item.title}</span>
              {item.badge ? <span className="menu-badge">{item.badge}</span> : null}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="user-card">
          <div className="user-avatar" aria-hidden="true">
            {initials}
          </div>
          <div className="user-info">
            <span className="user-name">{fullName}</span>
            <span className="user-role">{formatRole(user?.role) || "User"}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;