import React, { useEffect, useState } from "react";
import { adminFetch } from "./adminApi";

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
}

function Stars({ value }) {
  const n = Math.max(0, Math.min(5, Number(value) || 0));
  return <span style={{ color: "#e0a100", fontWeight: 700 }}>{"★".repeat(n)}{"☆".repeat(5 - n)}</span>;
}

export default function AdminFeedback() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      const res = await adminFetch(`/admin/feedback${qs.toString() ? `?${qs}` : ""}`);
      setData(res);
    } catch (e) {
      setError(e.message || "Unable to load feedback.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const summary = data?.summary || { total: 0, averageRating: 0, distribution: [] };
  const feedback = data?.feedback || [];
  const maxDist = Math.max(1, ...(summary.distribution || []).map((d) => d.count));

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Feedback Management</h1>
          <p className="admin-page-sub">Monitor student ratings and reviews from completed exchanges.</p>
        </div>
      </div>

      {error && <div className="admin-alert error">{error}</div>}

      {loading && !data ? (
        <div className="admin-panel"><div className="admin-inline-loading"><div className="admin-spinner" style={{margin:"0 auto 10px"}} />Loading feedback...</div></div>
      ) : (
        <>
          <div className="admin-grid-2">
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2 className="admin-panel-title">Platform Satisfaction</h2>
                  <p className="admin-panel-sub">Based on exchange reviews</p>
                </div>
              </div>
              <div style={{ display: "flex", gap: 28, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ textAlign: "center", minWidth: 140 }}>
                  <div style={{ fontSize: 44, fontWeight: 800, color: "#1a1f36", lineHeight: 1 }}>{summary.averageRating || 0}</div>
                  <div style={{ marginTop: 8 }}><Stars value={Math.round(summary.averageRating)} /></div>
                  <div className="muted" style={{ marginTop: 8 }}>{summary.total} review{summary.total === 1 ? "" : "s"}</div>
                </div>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div className="admin-chart">
                    {(summary.distribution || []).slice().reverse().map((d) => (
                      <div className="admin-bar-row" key={d.star}>
                        <div className="admin-bar-label" style={{ width: 48 }}>{d.star} star</div>
                        <div className="admin-bar-track">
                          <div className="admin-bar-fill amber" style={{ width: `${(d.count / maxDist) * 100}%` }} />
                        </div>
                        <div className="admin-bar-value">{d.count}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2 className="admin-panel-title">Summary</h2>
                  <p className="admin-panel-sub">What this means</p>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="admin-stat-card" style={{ boxShadow: "none" }}>
                  <div className="admin-stat-icon green">⭐</div>
                  <div>
                    <div className="admin-stat-label">Average Rating</div>
                    <div className="admin-stat-value" style={{ fontSize: 24 }}>{summary.averageRating || 0} / 5</div>
                  </div>
                </div>
                <div className="admin-stat-card" style={{ boxShadow: "none" }}>
                  <div className="admin-stat-icon blue">📝</div>
                  <div>
                    <div className="admin-stat-label">Total Reviews</div>
                    <div className="admin-stat-value" style={{ fontSize: 24 }}>{summary.total}</div>
                  </div>
                </div>
                <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
                  Feedback is collected from real exchange reviews stored in MongoDB. Use this to monitor platform quality and student satisfaction.
                </p>
              </div>
            </div>
          </div>

          <div className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2 className="admin-panel-title">Student Reviews ({feedback.length})</h2>
                <p className="admin-panel-sub">Ratings and feedback from exchanges</p>
              </div>
              <div className="admin-filters">
                <input className="admin-input" placeholder="Search reviewer, skill, feedback..." value={search} onChange={(e) => setSearch(e.target.value)} />
                <button className="admin-btn primary" onClick={load} disabled={loading}>{loading ? "Loading..." : "Search"}</button>
                <button className="admin-btn ghost" onClick={() => { setSearch(""); setTimeout(load, 0); }}>Reset</button>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Reviewer</th>
                    <th>Exchange</th>
                    <th>Rating</th>
                    <th>Feedback</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="5"><div className="admin-inline-loading">Loading feedback...</div></td></tr>
                  ) : feedback.length === 0 ? (
                    <tr><td colSpan="5" className="admin-empty">No feedback found yet.</td></tr>
                  ) : feedback.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{f.reviewer?.fullName || "User"}</div>
                        <div className="muted">{f.reviewer?.email || ""}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{f.exchange?.teachSkill} ↔ {f.exchange?.learnSkill}</div>
                        <div className="muted">{f.exchange?.requester?.fullName} / {f.exchange?.receiver?.fullName}</div>
                      </td>
                      <td><Stars value={f.rating} /> <span className="muted">({f.rating})</span></td>
                      <td style={{ maxWidth: 320 }}>{f.feedback || <span className="muted">No written feedback</span>}</td>
                      <td>{formatDate(f.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
