import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { Menu, Search, Bell, Settings } from "lucide-react";
import "./Navbar.css";

interface NavbarProps {
  onToggle: () => void;
  isSidebarOpen: boolean;
  notificationCount?: number;
}

// "/dashboard/students/42" -> "Students"; falls back to "Dashboard"
const getPageTitle = (pathname: string): string => {
  const segment = pathname
    .split("/")
    .filter(Boolean)
    .filter((s) => !/^\d+$|^[0-9a-f-]{32,}$/i.test(s)) // skip ids / uuids
    .pop();
  if (!segment) return "Dashboard";
  return segment
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
};

const Navbar = ({ onToggle, isSidebarOpen, notificationCount = 0 }: NavbarProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const { pathname } = useLocation();
  const { user } = useSelector((state: any) => state.auth); // swap `any` for your RootState

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ");
  const initials =
    `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase() || "U";

  // Ctrl/Cmd + K focuses search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="navbar">
      <div className="navbar-left">
        {/* Only shown when the sidebar is closed; the X inside the sidebar closes it */}
        {!isSidebarOpen && (
          <button
            type="button"
            className="hamburger-btn"
            onClick={onToggle}
            aria-label="Open sidebar"
          >
            <Menu size={20} strokeWidth={1.75} />
          </button>
        )}
        <div className="navbar-title">{getPageTitle(pathname)}</div>
      </div>

      <div className="navbar-right">
        <div className="search-wrapper" role="search">
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            placeholder="Search students, classes..."
            aria-label="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          {!searchQuery && <kbd className="search-kbd">Ctrl K</kbd>}
        </div>

        <div className="navbar-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={
              notificationCount > 0
                ? `Notifications, ${notificationCount} unread`
                : "Notifications"
            }
          >
            <Bell size={18} strokeWidth={1.75} />
            {notificationCount > 0 && (
              <span className="badge" aria-hidden="true">
                {notificationCount > 9 ? "9+" : notificationCount}
              </span>
            )}
          </button>

          <button type="button" className="icon-btn" aria-label="Settings">
            <Settings size={18} strokeWidth={1.75} />
          </button>

          <div className="user-profile">
            <div className="user-avatar-nav" aria-hidden="true">
              {initials}
            </div>
            {fullName && <span className="user-name-nav">{fullName}</span>}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;