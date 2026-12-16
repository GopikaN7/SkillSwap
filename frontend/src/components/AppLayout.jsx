import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import "./AppLayout.css";

const NAV_LINKS = [
  { to: "/dashboard", label: "⌂ Dashboard" },
  { to: "/learn-skills", label: "📚 Explore Skills" },
  { to: "/find-people", label: "👥 Find People" },
  { to: "/received-requests", label: "📩 Received Requests" },
  { to: "/exchanges", label: "🔄 My Exchanges" },
  { to: "/learning-plans", label: "📝 Learning Plans" },
  { to: "/profile", label: "👤 My Profile" }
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
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              {link.label}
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
            Logout ↪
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
