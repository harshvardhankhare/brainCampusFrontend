import { useState, useEffect, useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import ErrorBoundary from "../common/ErrorBoundary";
import "./dashboard.css";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

const MOBILE_QUERY = "(max-width: 1023px)";
const STORAGE_KEY = "bc:sidebar-collapsed";

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

const readCollapsed = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
};

const DashboardLayout = () => {
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const [isCollapsed, setIsCollapsed] = useState(readCollapsed); // desktop icon rail
  const [isMobileOpen, setIsMobileOpen] = useState(false);       // mobile drawer
  const { pathname } = useLocation();

  // Remember the desktop preference
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(isCollapsed));
    } catch {
      /* storage unavailable, ignore */
    }
  }, [isCollapsed]);

  // Close the mobile drawer after navigating
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  // Reset the drawer when crossing the breakpoint
  useEffect(() => {
    if (!isMobile) setIsMobileOpen(false);
  }, [isMobile]);

  // Drawer: close on Escape and lock background scroll
  useEffect(() => {
    if (!isMobileOpen) return;
    const onKeyDown = (e) => e.key === "Escape" && setIsMobileOpen(false);
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [isMobileOpen]);

  const toggleSidebar = useCallback(() => {
    if (isMobile) setIsMobileOpen((open) => !open);
    else setIsCollapsed((collapsed) => !collapsed);
  }, [isMobile]);

  const closeMobile = useCallback(() => setIsMobileOpen(false), []);

  const layoutClass = [
    "dashboard-layout",
    !isMobile && isCollapsed ? "collapsed" : "",
    isMobile && isMobileOpen ? "mobile-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={layoutClass}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <div className="dashboard-sidebar">
        <Sidebar
          onToggle={toggleSidebar}
          onNavigate={closeMobile}
        />
      </div>

      {isMobile && isMobileOpen && (
        <div className="dashboard-backdrop" onClick={closeMobile} aria-hidden="true" />
      )}

      <div className="dashboard-main">
      <Navbar
        onToggle={toggleSidebar}
        isSidebarOpen={isMobile ? isMobileOpen : !isCollapsed}
        notificationCount={0}
      />
        <main id="main-content" className="dashboard-content" tabIndex={-1}>
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;