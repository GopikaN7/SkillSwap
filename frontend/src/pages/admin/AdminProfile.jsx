import React from "react";
import { useOutletContext } from "react-router-dom";

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString([], { year: "numeric", month: "long", day: "numeric" });
}

export default function AdminProfile() {
  const { admin, logout } = useOutletContext() || {};

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Admin Profile</h1>
          <p className="admin-page-sub">Your administrator account details.</p>
        </div>
      </div>

      <div className="admin-grid-2-equal">
        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2 className="admin-panel-title">Profile Information</h2>
              <p className="admin-panel-sub">Verified from the database</p>
            </div>
            <span className="admin-badge purple">Administrator</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 22 }}>
            <div style={{ width: 64, height: 64, borderRadius: 18, background: "linear-gradient(135deg,#5b5bd6,#9b8af0)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 800 }}>
              {(admin?.fullName || "A").charAt(0).toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 750, color: "#1a1f36" }}>{admin?.fullName || "Admin"}</div>
              <div className="muted">{admin?.email || "—"}</div>
            </div>
          </div>

          <div className="admin-detail-grid">
            <div>
              <div className="admin-detail-label">Full Name</div>
              <div className="admin-detail-value">{admin?.fullName || "—"}</div>
            </div>
            <div>
              <div className="admin-detail-label">Email</div>
              <div className="admin-detail-value">{admin?.email || "—"}</div>
            </div>
            <div>
              <div className="admin-detail-label">Role</div>
              <div className="admin-detail-value">{admin?.role || "admin"}</div>
            </div>
            <div>
              <div className="admin-detail-label">Account Created</div>
              <div className="admin-detail-value">{formatDate(admin?.createdAt)}</div>
            </div>
          </div>
        </div>

        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h2 className="admin-panel-title">Session & Security</h2>
              <p className="admin-panel-sub">Admin access controls</p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ padding: 14, background: "#f8f9fd", borderRadius: 12, border: "1px solid #eceef5" }}>
              <div style={{ fontWeight: 650, color: "#2f3550", marginBottom: 6 }}>Protected Admin Access</div>
              <div className="muted" style={{ lineHeight: 1.7 }}>
                This panel is protected by backend admin-role verification. Student accounts and unauthorized users cannot access admin APIs or pages.
              </div>
            </div>
            <div style={{ padding: 14, background: "#f8f9fd", borderRadius: 12, border: "1px solid #eceef5" }}>
              <div style={{ fontWeight: 650, color: "#2f3550", marginBottom: 6 }}>Separate Login</div>
              <div className="muted" style={{ lineHeight: 1.7 }}>
                Admin login is separate from student login. Admin accounts are created securely (not through public signup).
              </div>
            </div>

            <div style={{ marginTop: 8 }}>
              <button className="admin-btn danger" onClick={logout}>
                Logout from Admin Panel
              </button>
              <p className="muted" style={{ marginTop: 10, fontSize: 12 }}>
                Logging out will clear your admin session and return you to the Admin Login page.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
