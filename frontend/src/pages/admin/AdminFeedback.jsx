import React, { useEffect, useState } from "react";
import { Star, MessageSquareText, ArrowLeftRight } from "lucide-react";
import { adminFetch } from "./adminApi";

function formatDate(d) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
}

function Stars({ value }) {
  const n = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <span style={{ color: "#e0a100", display: "inline-flex", gap: 2 }} aria-label={`${n} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={14} fill={i < n ? "currentColor" : "none"} aria-hidden="true" />
      ))}
    </span>
  );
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
      const result = await adminFetch(`/admin/feedback${qs.toString() ? `?${qs}` : ""}`);
      setData(result);
    } catch (err) {
      setError(err.message || "Unable to load feedback.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line

  const reviews = data?.reviews || [];
  const stats = data?.stats || {};

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Feedback & Ratings</h1>
          <p className="admin-page-sub">Reviews students left after completing exchanges.</p>
        </div>
        <button type="button" className="admin-btn admin-btn-primary" onClick={load}>Refresh</button>
      </div>

      {error && <div className="admin-error">{error}</div>}

      <div className="admin-stats-grid" style={{ marginBottom: 18 }}>
        <div className="admin-stat-card">
          <div className="admin-stat-top">
            <div className="admin-stat-icon amber"><Star size={20} aria-hidden="true" /></div>
          </div>
          <div className="admin-stat-label">Average Rating</div>
          <div className="admin-stat-value">{stats.avgRating ? Number(stats.avgRating).toFixed(2) : "-"}</div>
          <div className="admin-stat-note">Across all exchange reviews</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-top">
            <div className="admin-stat-icon blue"><MessageSquareText size={20} aria-hidden="true" /></div>
          </div>
          <div className="admin-stat-label">Total Reviews</div>
          <div className="admin-stat-value">{stats.totalReviews ?? 0}</div>
          <div className="admin-stat-note">Feedback entries submitted</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-top">
            <div className="admin-stat-icon green"><Star size={20} aria-hidden="true" /></div>
          </div>
          <div className="admin-stat-label">5-Star Reviews</div>
          <div className="admin-stat-value">{stats.fiveStar ?? 0}</div>
          <div className="admin-stat-note">Top-rated experiences</div>
        </div>
      </div>

      <div className="admin-panel">
        <div className="admin-panel-header">
          <div>
            <h3 className="admin-panel-title">All Feedback</h3>
            <p className="admin-panel-sub">{reviews.length} review{reviews.length === 1 ? "" : "s"}</p>
          </div>
          <div className="admin-panel-actions">
            <input className="admin-input" placeholder="Search reviewer / receiver / feedback..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} />
            <button type="button" className="admin-btn admin-btn-soft" onClick={load}>Search</button>
          </div>
        </div>
        {loading ? <div className="admin-empty">Loading feedback...</div> : reviews.length === 0 ? <div className="admin-empty">No feedback found.</div> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Reviewer</th>
                  <th>Reviewed</th>
                  <th>Exchange</th>
                  <th>Rating</th>
                  <th>Feedback</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((r, idx) => (
                  <tr key={`${r.exchangeId}-${idx}`}>
                    <td>
                      <div className="admin-user-cell">
                        <div className="admin-avatar sm">{(r.reviewer?.fullName || "?").charAt(0).toUpperCase()}</div>
                        <div>
                          <div className="admin-user-name">{r.reviewer?.fullName || "Unknown"}</div>
                          <div className="admin-user-email">{r.reviewer?.email || ""}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="admin-user-cell">
                        <div className="admin-avatar sm teal">{(r.reviewee?.fullName || "?").charAt(0).toUpperCase()}</div>
                        <div>
                          <div className="admin-user-name">{r.reviewee?.fullName || "Unknown"}</div>
                          <div className="admin-user-email">{r.reviewee?.email || ""}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="admin-exchange-skills">
                        <span className="admin-skill-pill teach">{r.exchange?.teachSkill || "-"}</span>
                        <span className="admin-arrow"><ArrowLeftRight size={12} aria-hidden="true" style={{verticalAlign:'middle'}} /></span>
                        <span className="admin-skill-pill learn">{r.exchange?.learnSkill || "-"}</span>
                      </div>
                    </td>
                    <td><Stars value={r.rating} /></td>
                    <td style={{ maxWidth: 320, whiteSpace: "normal" }}>{r.feedback || <span className="admin-muted">No written feedback</span>}</td>
                    <td className="admin-muted">{formatDate(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
