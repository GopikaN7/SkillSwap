import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  Inbox,
  ArrowLeftRight,
  ClipboardList,
  UserRound,
  LogOut,
} from "lucide-react";
import "./AppLayout.css";

const NAV_LINKS = [
  { to: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/learn-skills", label: "Explore Skills", Icon: BookOpen },
  { to: "/find-people", label: "Find People", Icon: Users },
  { to: "/received-requests", label: "Received Requests", Icon: Inbox },
  { to: "/exchanges", label: "My Exchanges", Icon: ArrowLeftRight },
  { to: "/learning-plans", label: "Learning Plans", Icon: ClipboardList },
  { to: "/profile", label: "My Profile", Icon: UserRound },
];

function AppLayout() {
  const navigate = useNavigate();

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("skillswapUser") || "{}");
    } catch {
      return {};
    }
  })();

  const handleLogout = () => {
    localStorage.removeItem("skillswapToken");
    localStorage.removeItem("skillswapUser");
    navigate("/login", { replace: true });
  };

  return (
    <div className="app-layout">
      <aside className="app-sidebar">
        <div className="app-brand">
          <img
            src="/favicon.svg"
            alt="SkillSwap logo"
            className="app-brand-logo"
          />
          <h2>SkillSwap</h2>
        </div>

        <nav className="app-nav">
          {NAV_LINKS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon className="app-nav-icon" size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="app-sidebar-bottom">
          <p className="app-sidebar-user">
            Signed in as{" "}
            <strong>{user.fullName || user.name || "Student"}</strong>
          </p>

          <button
            type="button"
            className="app-logout-btn"
            onClick={handleLogout}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Logout</span>
          </button>

          <p className="app-sidebar-copy">SkillSwap © 2026</p>
        </div>
      </aside>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

export default AppLayout;
