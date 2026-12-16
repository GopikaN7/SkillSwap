import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { adminFetch, setAdminSession, clearAdminSession } from "./adminApi";
import "./admin.css";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // Ensure any stale admin session is cleared before a new login attempt.
      clearAdminSession();
      const data = await adminFetch("/admin/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAdminSession(data.token, data.admin);
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to login.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <div className="admin-login-brand">
          <div className="admin-brand-mark">SS</div>
          <div>
            <div className="admin-login-brand-name">SkillSwap</div>
            <div className="admin-login-brand-sub">Administration</div>
          </div>
        </div>

        <h1 className="admin-login-title">Admin Login</h1>
        <p className="admin-login-sub">
          Sign in with your administrator account to manage the platform.
        </p>

        {error && <div className="admin-alert error">{error}</div>}

        <form onSubmit={handleSubmit} className="admin-login-form">
          <label className="admin-field">
            <span>Admin Email</span>
            <input
              type="email"
              className="admin-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter admin email"
              required
              autoComplete="username"
            />
          </label>

          <label className="admin-field">
            <span>Password</span>
            <input
              type="password"
              className="admin-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              autoComplete="current-password"
            />
          </label>

          <button type="submit" className="admin-btn primary admin-login-submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in to Admin Panel"}
          </button>
        </form>

        <div className="admin-login-footer">
          <span>Not an admin?</span>{" "}
          <Link to="/login">Go to Student Login</Link>
        </div>
        <p className="admin-login-note">
          Admin access is restricted. Student accounts cannot sign in here.
        </p>
      </div>
    </div>
  );
}
