import React, { useEffect, useState } from "react";
import { adminFetch } from "./adminApi";

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString([], { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const statusBadge = (s) => {
  const v = (s || "").toLowerCase();
  if (v === "resolved") return "green";
  if (v === "reviewed") return "blue";
  if (v === "pending") return "amber";
  return "gray";
};

export default function AdminReports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editStatus, setEditStatus] = useState("pending");
  const [adminNote, setAdminNote] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (status) qs.set("status", status);
      if (type) qs.set("type", type);
      const data = await adminFetch(`/admin/reports${qs.toString() ? `?${qs}` : ""}`);
      setReports(data.reports || []);
    } catch (e) {
      setError(e.message || "Unable to load reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const openReport = (r) => {
    setSelected(r);
    setEditStatus(r.status || "pending");
    setAdminNote(r.adminNote || "");
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const data = await adminFetch(`/admin/reports/${selected._id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: editStatus, adminNote }),
      });
      setNotice(data.message);
      setReports((prev) => prev.map((r) => (String(r._id) === String(selected._id) ? data.report : r)));
      setSelected(data.report);
    } catch (e) {
      setError(e.message || "Unable to update report.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Reports & Complaints</h1>
          <p className="admin-page-sub">Review student reports, track status, and resolve complaints.</p>
        </div>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {notice && <div className="admin-alert success">{notice}</div>}

      <div className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2 className="admin-panel-title">All Reports ({reports.length})</h2>
            <p className="admin-panel-sub">Reports submitted by students</p>
          </div>
          <div className="admin-filters">
            <input className="admin-input" placeholder="Search subject/description..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="reviewed">Reviewed</option>
              <option value="resolved">Resolved</option>
            </select>
            <select className="admin-select" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              <option value="user">User</option>
              <option value="chat">Chat</option>
              <option value="exchange">Exchange</option>
              <option value="skill">Skill</option>
              <option value="other">Other</option>
            </select>
            <button className="admin-btn primary" onClick={load} disabled={loading}>{loading ? "Loading..." : "Search"}</button>
            <button className="admin-btn ghost" onClick={() => { setSearch(""); setStatus(""); setType(""); setTimeout(load, 0); }}>Reset</button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Type</th>
                <th>Reporter</th>
                <th>Reported User</th>
                <th>Status</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7"><div className="admin-inline-loading">Loading reports...</div></td></tr>
              ) : reports.length === 0 ? (
                <tr><td colSpan="7" className="admin-empty">No reports found. (Students can submit reports from the app; this list will populate automatically.)</td></tr>
              ) : reports.map((r) => (
                <tr key={r._id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.subject}</div>
                    <div className="muted" style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.description}</div>
                  </td>
                  <td><span className="admin-badge gray">{r.type}</span></td>
                  <td>{r.reporter?.fullName || "—"}</td>
                  <td>{r.reportedUser?.fullName || "—"}</td>
                  <td><span className={`admin-badge ${statusBadge(r.status)}`}>{r.status}</span></td>
                  <td>{formatDate(r.createdAt)}</td>
                  <td><button className="admin-btn ghost sm" onClick={() => openReport(r)}>Review</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="admin-modal-backdrop" onClick={() => setSelected(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h2 className="admin-modal-title">Report Details</h2>
                <p className="admin-page-sub" style={{ marginTop: 4 }}>Review and update the complaint status.</p>
              </div>
              <button className="admin-btn ghost sm" onClick={() => setSelected(null)}>Close</button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-detail-grid">
                <div><div className="admin-detail-label">Subject</div><div className="admin-detail-value">{selected.subject}</div></div>
                <div><div className="admin-detail-label">Type</div><div className="admin-detail-value"><span className="admin-badge gray">{selected.type}</span></div></div>
                <div><div className="admin-detail-label">Reporter</div><div className="admin-detail-value">{selected.reporter?.fullName || "—"} <div className="muted">{selected.reporter?.email}</div></div></div>
                <div><div className="admin-detail-label">Reported User</div><div className="admin-detail-value">{selected.reportedUser?.fullName || "—"} <div className="muted">{selected.reportedUser?.email}</div></div></div>
                <div><div className="admin-detail-label">Conversation With</div><div className="admin-detail-value">{selected.conversationWith?.fullName || "—"}</div></div>
                <div><div className="admin-detail-label">Created</div><div className="admin-detail-value">{formatDate(selected.createdAt)}</div></div>
                <div className="admin-detail-block"><div className="admin-detail-label">Description</div><div className="admin-detail-value" style={{ whiteSpace: "pre-wrap" }}>{selected.description}</div></div>

                <div>
                  <div className="admin-detail-label">Status</div>
                  <select className="admin-select" value={editStatus} onChange={(e) => setEditStatus(e.target.value)} style={{ width: "100%" }}>
                    <option value="pending">Pending</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <div>
                  <div className="admin-detail-label">Resolved At</div>
                  <div className="admin-detail-value">{selected.resolvedAt ? formatDate(selected.resolvedAt) : "—"}</div>
                </div>
                <div className="admin-detail-block">
                  <div className="admin-detail-label">Admin Note</div>
                  <textarea
                    className="admin-input"
                    style={{ width: "100%", minHeight: 90, resize: "vertical", boxSizing: "border-box" }}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Add an internal note about action taken..."
                    maxLength={1000}
                  />
                </div>
              </div>
            </div>
            <div className="admin-modal-foot">
              <button className="admin-btn ghost" onClick={() => setSelected(null)}>Cancel</button>
              <button className="admin-btn primary" onClick={save} disabled={saving}>{saving ? "Saving..." : "Save Update"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
