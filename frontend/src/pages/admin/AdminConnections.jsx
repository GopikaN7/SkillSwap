import React, { useEffect, useState } from "react";
import { adminFetch } from "./adminApi";

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
}

const statusBadge = (s) => {
  const v = (s || "").toLowerCase();
  if (v === "accepted") return "green";
  if (v === "pending") return "amber";
  if (v === "rejected") return "red";
  return "gray";
};

export default function AdminConnections() {
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (status) qs.set("status", status);
      const data = await adminFetch(`/admin/connections${qs.toString() ? `?${qs}` : ""}`);
      setConnections(data.connections || []);
    } catch (e) {
      setError(e.message || "Unable to load connections.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const doDelete = async () => {
    if (!confirm) return;
    setBusyId(confirm._id); setError(""); setNotice("");
    try {
      const data = await adminFetch(`/admin/connections/${confirm._id}`, { method: "DELETE" });
      setNotice(data.message);
      setConnections((prev) => prev.filter((c) => String(c._id) !== String(confirm._id)));
    } catch (e) {
      setError(e.message || "Unable to remove connection.");
    } finally {
      setBusyId(""); setConfirm(null);
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Connection Management</h1>
          <p className="admin-page-sub">Monitor student connection requests and manage inappropriate connections.</p>
        </div>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {notice && <div className="admin-alert success">{notice}</div>}

      <div className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2 className="admin-panel-title">All Connections ({connections.length})</h2>
            <p className="admin-panel-sub">Real connection records from MongoDB</p>
          </div>
          <div className="admin-filters">
            <input className="admin-input" placeholder="Search by student name/email..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
            </select>
            <button className="admin-btn primary" onClick={load} disabled={loading}>{loading ? "Loading..." : "Search"}</button>
            <button className="admin-btn ghost" onClick={() => { setSearch(""); setStatus(""); setTimeout(load, 0); }}>Reset</button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Sender</th>
                <th>Receiver</th>
                <th>Status</th>
                <th>Requested</th>
                <th>Updated</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6"><div className="admin-inline-loading">Loading connections...</div></td></tr>
              ) : connections.length === 0 ? (
                <tr><td colSpan="6" className="admin-empty">No connections found.</td></tr>
              ) : (
                connections.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.sender?.fullName || "Unknown"}</div>
                      <div className="muted">{c.sender?.email || ""}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.receiver?.fullName || "Unknown"}</div>
                      <div className="muted">{c.receiver?.email || ""}</div>
                    </td>
                    <td><span className={`admin-badge ${statusBadge(c.status)}`}>{c.status}</span></td>
                    <td>{formatDate(c.createdAt)}</td>
                    <td>{formatDate(c.updatedAt)}</td>
                    <td>
                      <button className="admin-btn danger sm" disabled={busyId === c._id} onClick={() => setConfirm(c)}>Remove</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirm && (
        <div className="admin-modal-backdrop" onClick={() => setConfirm(null)}>
          <div className="admin-modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head"><h2 className="admin-modal-title">Remove Connection</h2></div>
            <div className="admin-modal-body">
              <p className="admin-confirm-text">
                Remove the connection between <strong>{confirm.sender?.fullName}</strong> and <strong>{confirm.receiver?.fullName}</strong>? This cannot be undone.
              </p>
            </div>
            <div className="admin-modal-foot">
              <button className="admin-btn ghost" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="admin-btn danger" onClick={doDelete} disabled={busyId === confirm._id}>{busyId === confirm._id ? "Removing..." : "Remove"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
