import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { adminFetch, clearAdminSession, getAdminUser } from "./adminApi";
import "./admin.css";

const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: "📊" },
  { to: "/admin/students", label: "Students", icon: "👥" },
  { to: "/admin/skills", label: "Skills", icon: "🧩" },
  { to: "/admin/exchanges", label: "Exchanges", icon: "🔁" },
  { to: "/admin/connections", label: "Connections", icon: "🤝" },
  { to: "/admin/chats", label: "Chat Monitor", icon: "💬" },
  { to: "/admin/reports", label: "Reports", icon: "🚩" },
  { to: "/admin/feedback", label: "Feedback", icon: "⭐" },
  { to: "/admin/profile", label: "Admin Profile", icon: "🛡️" },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(getAdminUser());
  const [status, setStatus] = useState("checking"); // checking | ok | no

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await adminFetch("/admin/me");
        if (!active) return;
        setAdmin(data.admin);
        localStorage.setItem("skillswapAdminUser", JSON.stringify(data.admin));
        setStatus("ok");
      } catch (e) {
        if (!active) return;
        clearAdminSession();
        setStatus("no");
      }
    })();
    return () => { active = false; };
  }, []);

  const logout = () => {
    clearAdminSession();
    navigate("/admin/login", { replace: true });
  };

  if (status === "checking") {
    return (
      <div className="admin-loading-screen">
        <div className="admin-spinner" />
        <p>Verifying admin session...</p>
      </div>
    );
  }

  if (status === "no") {
    return <NavigateToAdminLogin />;
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-mark">SS</div>
          <div>
            <div className="admin-brand-name">SkillSwap</div>
            <div className="admin-brand-sub">Admin Panel</div>
          </div>
        </div>

        <nav className="admin-nav">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                "admin-nav-link" + (isActive ? " active" : "")
              }
            >
              <span className="admin-nav-icon">{l.icon}</span>
              <span>{l.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-side-user">
            <div className="admin-side-avatar">
              {(admin?.fullName || "A").charAt(0).toUpperCase()}
            </div>
            <div className="admin-side-user-meta">
              <div className="admin-side-name">{admin?.fullName || "Admin"}</div>
              <div className="admin-side-email">{admin?.email || ""}</div>
            </div>
          </div>
          <button className="admin-logout-btn" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <div className="admin-topbar-title">SkillSwap Administration</div>
            <div className="admin-topbar-sub">Manage the platform safely</div>
          </div>
          <div className="admin-topbar-right">
            <span className="admin-role-pill">ADMIN</span>
            <div className="admin-top-avatar">
              {(admin?.fullName || "A").charAt(0).toUpperCase()}
            </div>
          </div>
        </header>
        <div className="admin-content">
          <Outlet context={{ admin, setAdmin, logout }} />
        </div>
      </main>
    </div>
  );
}

function NavigateToAdminLogin() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate("/admin/login", { replace: true });
  }, [navigate]);
  return null;
}
