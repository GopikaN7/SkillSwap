import React, { useEffect, useState } from "react";
import { adminFetch } from "./adminApi";

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
}

const statusBadge = (s) => {
  const v = (s || "").toLowerCase();
  if (v === "completed" || v === "accepted") return "green";
  if (v === "pending" || v === "in-progress") return "amber";
  if (v === "rejected") return "red";
  return "gray";
};

export default function AdminExchanges() {
  const [exchanges, setExchanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (status) qs.set("status", status);
      const data = await adminFetch(`/admin/exchanges${qs.toString() ? `?${qs}` : ""}`);
      setExchanges(data.exchanges || []);
    } catch (e) {
      setError(e.message || "Unable to load exchanges.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const doDelete = async () => {
    if (!confirm) return;
    setBusyId(confirm._id); setError(""); setNotice("");
    try {
      const data = await adminFetch(`/admin/exchanges/${confirm._id}`, { method: "DELETE" });
      setNotice(data.message);
      setExchanges((prev) => prev.filter((x) => String(x._id) !== String(confirm._id)));
      if (selected && String(selected._id) === String(confirm._id)) setSelected(null);
    } catch (e) {
      setError(e.message || "Unable to remove exchange.");
    } finally {
      setBusyId(""); setConfirm(null);
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Exchange Management</h1>
          <p className="admin-page-sub">Monitor and manage skill exchange requests and progress.</p>
        </div>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {notice && <div className="admin-alert success">{notice}</div>}

      <div className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2 className="admin-panel-title">All Exchanges ({exchanges.length})</h2>
            <p className="admin-panel-sub">Real exchange records from MongoDB</p>
          </div>
          <div className="admin-filters">
            <input className="admin-input" placeholder="Search by student or skill..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="in-progress">In Progress</option>
              <option value="completed">Completed</option>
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
                <th>Requester</th>
                <th>Receiver</th>
                <th>Teach / Learn</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6"><div className="admin-inline-loading">Loading exchanges...</div></td></tr>
              ) : exchanges.length === 0 ? (
                <tr><td colSpan="6" className="admin-empty">No exchanges found.</td></tr>
              ) : (
                exchanges.map((ex) => (
                  <tr key={ex._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ex.requester?.fullName || "Unknown"}</div>
                      <div className="muted">{ex.requester?.email || ""}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ex.receiver?.fullName || "Unknown"}</div>
                      <div className="muted">{ex.receiver?.email || ""}</div>
                    </td>
                    <td>
                      <div><span className="muted">Teaches:</span> {ex.teachSkill}</div>
                      <div><span className="muted">Learns:</span> {ex.learnSkill}</div>
                    </td>
                    <td><span className={`admin-badge ${statusBadge(ex.status)}`}>{ex.status}</span></td>
                    <td>{formatDate(ex.createdAt)}</td>
                    <td>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button className="admin-btn ghost sm" onClick={() => setSelected(ex)}>View</button>
                        <button className="admin-btn danger sm" disabled={busyId === ex._id} onClick={() => setConfirm(ex)}>Remove</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="admin-modal-backdrop" onClick={() => setSelected(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h2 className="admin-modal-title">Exchange Details</h2>
                <p className="admin-page-sub" style={{ marginTop: 4 }}>Full exchange record.</p>
              </div>
              <button className="admin-btn ghost sm" onClick={() => setSelected(null)}>Close</button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-detail-grid">
                <div><div className="admin-detail-label">Requester</div><div className="admin-detail-value">{selected.requester?.fullName || "—"} <div className="muted">{selected.requester?.email}</div></div></div>
                <div><div className="admin-detail-label">Receiver</div><div className="admin-detail-value">{selected.receiver?.fullName || "—"} <div className="muted">{selected.receiver?.email}</div></div></div>
                <div><div className="admin-detail-label">Skill Offered (Teach)</div><div className="admin-detail-value">{selected.teachSkill || "—"}</div></div>
                <div><div className="admin-detail-label">Skill Requested (Learn)</div><div className="admin-detail-value">{selected.learnSkill || "—"}</div></div>
                <div><div className="admin-detail-label">Status</div><div className="admin-detail-value"><span className={`admin-badge ${statusBadge(selected.status)}`}>{selected.status}</span></div></div>
                <div><div className="admin-detail-label">Learning Type</div><div className="admin-detail-value">{selected.learningType || "chat"}</div></div>
                <div><div className="admin-detail-label">Requester Completed</div><div className="admin-detail-value">{selected.requesterCompleted ? "Yes" : "No"}</div></div>
                <div><div className="admin-detail-label">Receiver Completed</div><div className="admin-detail-value">{selected.receiverCompleted ? "Yes" : "No"}</div></div>
                <div><div className="admin-detail-label">Created</div><div className="admin-detail-value">{formatDate(selected.createdAt)}</div></div>
                <div><div className="admin-detail-label">Reviews</div><div className="admin-detail-value">{(selected.reviews || []).length}</div></div>
                {(selected.reviews || []).length > 0 && (
                  <div className="admin-detail-block">
                    <div className="admin-detail-label">Review Details</div>
                    <div className="admin-detail-value">
                      {selected.reviews.map((r, i) => (
                        <div key={r._id || i} style={{ padding: "8px 0", borderBottom: "1px solid #f0f1f5" }}>
                          <strong>{r.reviewer?.fullName || "User"}</strong> — {r.rating}/5
                          {r.feedback ? <div className="muted" style={{ marginTop: 4 }}>{r.feedback}</div> : null}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {confirm && (
        <div className="admin-modal-backdrop" onClick={() => setConfirm(null)}>
          <div className="admin-modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head"><h2 className="admin-modal-title">Remove Exchange</h2></div>
            <div className="admin-modal-body">
              <p className="admin-confirm-text">
                Remove this exchange between <strong>{confirm.requester?.fullName}</strong> and <strong>{confirm.receiver?.fullName}</strong>? Linked learning plans for this exchange will also be removed.
              </p>
            </div>
            <div className="admin-modal-foot">
              <button className="admin-btn ghost" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="admin-btn danger" onClick={doDelete} disabled={busyId === confirm._id}>{busyId === confirm._id ? "Removing..." : "Remove Exchange"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
