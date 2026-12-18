import React, { useEffect, useState } from "react";
import { LayoutDashboard, Users, Puzzle, ArrowLeftRight, Handshake, MessageSquare, Flag, Star, Shield, LogOut } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { adminFetch, clearAdminSession, getAdminUser } from "./adminApi";
import "./admin.css";

const NAV = [
  { to: "/admin/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/admin/students", label: "Students", Icon: Users },
  { to: "/admin/skills", label: "Skills", Icon: Puzzle },
  { to: "/admin/exchanges", label: "Exchanges", Icon: ArrowLeftRight },
  { to: "/admin/connections", label: "Connections", Icon: Handshake },
  { to: "/admin/chats", label: "Chat Monitor", Icon: MessageSquare },
  { to: "/admin/reports", label: "Reports", Icon: Flag },
  { to: "/admin/feedback", label: "Feedback", Icon: Star },
  { to: "/admin/profile", label: "Admin Profile", Icon: Shield },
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
      } catch (err) {
        if (!active) return;
        if (err.status === 401 || err.status === 403) {
          clearAdminSession();
          setStatus("no");
        } else {
          // backend unreachable / transient - keep session, show shell
          setStatus("ok");
        }
      }
    })();
    return () => { active = false; };
  }, []);

  const handleLogout = () => {
    clearAdminSession();
    navigate("/admin/login", { replace: true });
  };

  if (status === "checking") {
    return (
      <div className="admin-gate">
        <div className="admin-gate-card">
          <div className="admin-spinner" />
          <p>Verifying admin session...</p>
        </div>
      </div>
    );
  }

  if (status === "no") {
    navigate("/admin/login", { replace: true });
    return null;
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-mark">S</div>
          <div>
            <div className="admin-brand-name">SkillSwap</div>
            <div className="admin-brand-sub">Admin Console</div>
          </div>
        </div>

        <nav className="admin-nav">
          {NAV.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => "admin-nav-link" + (isActive ? " active" : "")}>
              <span className="admin-nav-icon"><Icon size={18} aria-hidden="true" /></span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-side-user">
            <div className="admin-side-avatar">{(admin?.fullName || "A").charAt(0).toUpperCase()}</div>
            <div className="admin-side-user-meta">
              <div className="admin-side-user-name">{admin?.fullName || "Admin"}</div>
              <div className="admin-side-user-role">{admin?.role || "admin"}</div>
            </div>
          </div>
          <button type="button" className="admin-logout-btn" onClick={handleLogout}><LogOut size={15} aria-hidden="true" /><span>Logout</span></button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-topbar-kicker">SkillSwap Administration</p>
            <h2 className="admin-topbar-title">Platform Management</h2>
          </div>
          <div className="admin-topbar-right">
            <span className="admin-live-pill"><span className="admin-live-dot" />Live</span>
            <div className="admin-topbar-admin">
              <span className="admin-topbar-admin-name">{admin?.fullName || "Admin"}</span>
              <span className="admin-topbar-admin-email">{admin?.email || ""}</span>
            </div>
          </div>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
