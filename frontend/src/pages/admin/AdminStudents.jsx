import React, { useEffect, useMemo, useState } from "react";
import { adminFetch } from "./adminApi";

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
}

export default function AdminStudents() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // {type,id,name}
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (status) qs.set("status", status);
      const data = await adminFetch(`/admin/students${qs.toString() ? `?${qs}` : ""}`);
      setStudents(data.students || []);
    } catch (e) {
      setError(e.message || "Unable to load students.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const filteredCount = useMemo(() => students.length, [students]);

  const openDetails = async (id) => {
    setDetailLoading(true);
    setError("");
    try {
      const data = await adminFetch(`/admin/students/${id}`);
      setSelected(data.student);
    } catch (e) {
      setError(e.message || "Unable to load student details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmAction) return;
    const { type, id } = confirmAction;
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      if (type === "block" || type === "unblock") {
        const data = await adminFetch(`/admin/students/${id}/block`, { method: "PATCH" });
        setNotice(data.message);
        setStudents((prev) => prev.map((s) => (String(s._id) === String(id) ? { ...s, isBlocked: data.student.isBlocked } : s)));
        setSelected((prev) => (prev && String(prev._id) === String(id) ? { ...prev, isBlocked: data.student.isBlocked } : prev));
      } else if (type === "delete") {
        const data = await adminFetch(`/admin/students/${id}`, { method: "DELETE" });
        setNotice(data.message);
        setStudents((prev) => prev.filter((s) => String(s._id) !== String(id)));
        setSelected((prev) => (prev && String(prev._id) === String(id) ? null : prev));
      }
    } catch (e) {
      setError(e.message || "Action failed.");
    } finally {
      setBusyId("");
      setConfirmAction(null);
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Student Management</h1>
          <p className="admin-page-sub">View, search, block/unblock, or remove student accounts.</p>
        </div>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {notice && <div className="admin-alert success">{notice}</div>}

      <div className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2 className="admin-panel-title">All Students ({filteredCount})</h2>
            <p className="admin-panel-sub">Real student records from MongoDB</p>
          </div>
          <div className="admin-filters">
            <input className="admin-input" placeholder="Search by name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="admin-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
            </select>
            <button className="admin-btn primary" onClick={load} disabled={loading}>{loading ? "Loading..." : "Search"}</button>
            <button className="admin-btn ghost" onClick={() => { setSearch(""); setStatus(""); setTimeout(load, 0); }}>Reset</button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Email</th>
                <th>Department</th>
                <th>Joined</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6"><div className="admin-inline-loading">Loading students...</div></td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan="6" className="admin-empty">No students found.</td></tr>
              ) : (
                students.map((s) => (
                  <tr key={s._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.fullName || "Unnamed"}</div>
                      <div className="muted">{s.college || "No college info"}</div>
                    </td>
                    <td>{s.email}</td>
                    <td>{s.department || "—"}</td>
                    <td>{formatDate(s.createdAt)}</td>
                    <td>
                      <span className={`admin-badge ${s.isBlocked ? "red" : "green"}`}>
                        {s.isBlocked ? "Blocked" : "Active"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button className="admin-btn ghost sm" onClick={() => openDetails(s._id)}>View</button>
                        <button
                          className={`admin-btn sm ${s.isBlocked ? "success" : "warn"}`}
                          disabled={busyId === s._id}
                          onClick={() => setConfirmAction({ type: s.isBlocked ? "unblock" : "block", id: s._id, name: s.fullName })}
                        >
                          {s.isBlocked ? "Unblock" : "Block"}
                        </button>
                        <button
                          className="admin-btn danger sm"
                          disabled={busyId === s._id}
                          onClick={() => setConfirmAction({ type: "delete", id: s._id, name: s.fullName })}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(selected || detailLoading) && (
        <div className="admin-modal-backdrop" onClick={() => !detailLoading && setSelected(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h2 className="admin-modal-title">Student Profile</h2>
                <p className="admin-page-sub" style={{ marginTop: 4 }}>Full details from the database.</p>
              </div>
              <button className="admin-btn ghost sm" onClick={() => setSelected(null)}>Close</button>
            </div>
            <div className="admin-modal-body">
              {detailLoading ? (
                <div className="admin-inline-loading">Loading details...</div>
              ) : selected && (
                <div className="admin-detail-grid">
                  <div><div className="admin-detail-label">Full Name</div><div className="admin-detail-value">{selected.fullName || "—"}</div></div>
                  <div><div className="admin-detail-label">Email</div><div className="admin-detail-value">{selected.email || "—"}</div></div>
                  <div><div className="admin-detail-label">Department</div><div className="admin-detail-value">{selected.department || "—"}</div></div>
                  <div><div className="admin-detail-label">College</div><div className="admin-detail-value">{selected.college || "—"}</div></div>
                  <div><div className="admin-detail-label">Year of Study</div><div className="admin-detail-value">{selected.yearOfStudy || "—"}</div></div>
                  <div><div className="admin-detail-label">Status</div><div className="admin-detail-value"><span className={`admin-badge ${selected.isBlocked ? "red" : "green"}`}>{selected.isBlocked ? "Blocked" : "Active"}</span></div></div>
                  <div><div className="admin-detail-label">Skills Added</div><div className="admin-detail-value">{selected.stats?.skillsCount ?? 0}</div></div>
                  <div><div className="admin-detail-label">Connections</div><div className="admin-detail-value">{selected.stats?.connectionsCount ?? 0}</div></div>
                  <div><div className="admin-detail-label">Exchanges</div><div className="admin-detail-value">{selected.stats?.exchangesCount ?? 0}</div></div>
                  <div><div className="admin-detail-label">Joined</div><div className="admin-detail-value">{formatDate(selected.createdAt)}</div></div>
                  <div className="admin-detail-block"><div className="admin-detail-label">Bio</div><div className="admin-detail-value">{selected.bio || "—"}</div></div>
                  <div><div className="admin-detail-label">Can Teach</div><div className="admin-detail-value">{selected.teachSkills || "—"}</div></div>
                  <div><div className="admin-detail-label">Wants to Learn</div><div className="admin-detail-value">{selected.learnSkills || "—"}</div></div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="admin-modal-backdrop" onClick={() => setConfirmAction(null)}>
          <div className="admin-modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2 className="admin-modal-title">Confirm Action</h2>
            </div>
            <div className="admin-modal-body">
              <p className="admin-confirm-text">
                {confirmAction.type === "delete" && `Delete the student account "${confirmAction.name}"? This will also remove their related skills, connections, messages, exchanges, plans, sessions, and reports.`}
                {confirmAction.type === "block" && `Block "${confirmAction.name}"? They will not be able to use their account until unblocked.`}
                {confirmAction.type === "unblock" && `Unblock "${confirmAction.name}"? They will be able to log in again.`}
              </p>
            </div>
            <div className="admin-modal-foot">
              <button className="admin-btn ghost" onClick={() => setConfirmAction(null)}>Cancel</button>
              <button
                className={`admin-btn ${confirmAction.type === "delete" ? "danger" : confirmAction.type === "block" ? "warn" : "primary"}`}
                onClick={runConfirmedAction}
                disabled={busyId === confirmAction.id}
              >
                {busyId === confirmAction.id ? "Please wait..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
