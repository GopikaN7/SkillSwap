import React, { useEffect, useState } from "react";
import { adminFetch } from "./adminApi";

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
}

export default function AdminSkills() {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (category.trim()) qs.set("category", category.trim());
      const data = await adminFetch(`/admin/skills${qs.toString() ? `?${qs}` : ""}`);
      setSkills(data.skills || []);
    } catch (e) {
      setError(e.message || "Unable to load skills.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const doDelete = async () => {
    if (!confirm) return;
    setBusyId(confirm._id);
    setError(""); setNotice("");
    try {
      const data = await adminFetch(`/admin/skills/${confirm._id}`, { method: "DELETE" });
      setNotice(data.message);
      setSkills((prev) => prev.filter((s) => String(s._id) !== String(confirm._id)));
    } catch (e) {
      setError(e.message || "Unable to remove skill.");
    } finally {
      setBusyId("");
      setConfirm(null);
    }
  };

  const categories = [...new Set(skills.map((s) => s.category).filter(Boolean))];

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Skill Management</h1>
          <p className="admin-page-sub">Review skills added by students and remove inappropriate or duplicate entries.</p>
        </div>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {notice && <div className="admin-alert success">{notice}</div>}

      <div className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h2 className="admin-panel-title">All Skills ({skills.length})</h2>
            <p className="admin-panel-sub">Loaded from the Skill collection</p>
          </div>
          <div className="admin-filters">
            <input className="admin-input" placeholder="Search skill name..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <input className="admin-input" style={{ minWidth: 180 }} placeholder="Filter category..." value={category} onChange={(e) => setCategory(e.target.value)} list="admin-skill-cats" />
            <datalist id="admin-skill-cats">
              {categories.map((c) => <option key={c} value={c} />)}
            </datalist>
            <button className="admin-btn primary" onClick={load} disabled={loading}>{loading ? "Loading..." : "Search"}</button>
            <button className="admin-btn ghost" onClick={() => { setSearch(""); setCategory(""); setTimeout(load, 0); }}>Reset</button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Skill</th>
                <th>Category</th>
                <th>Owner</th>
                <th>Owner Email</th>
                <th>Added</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6"><div className="admin-inline-loading">Loading skills...</div></td></tr>
              ) : skills.length === 0 ? (
                <tr><td colSpan="6" className="admin-empty">No skills found.</td></tr>
              ) : (
                skills.map((skill) => (
                  <tr key={skill._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{skill.name}</div>
                      {skill.description && <div className="muted" style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{skill.description}</div>}
                    </td>
                    <td><span className="admin-badge purple">{skill.category || "Other"}</span></td>
                    <td>{skill.user?.fullName || "Unknown"}</td>
                    <td className="muted">{skill.user?.email || "—"}</td>
                    <td>{formatDate(skill.createdAt)}</td>
                    <td>
                      <button className="admin-btn danger sm" disabled={busyId === skill._id} onClick={() => setConfirm(skill)}>
                        Remove
                      </button>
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
            <div className="admin-modal-head"><h2 className="admin-modal-title">Remove Skill</h2></div>
            <div className="admin-modal-body">
              <p className="admin-confirm-text">
                Remove the skill <strong>{confirm.name}</strong> added by <strong>{confirm.user?.fullName || "this user"}</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="admin-modal-foot">
              <button className="admin-btn ghost" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="admin-btn danger" onClick={doDelete} disabled={busyId === confirm._id}>
                {busyId === confirm._id ? "Removing..." : "Remove Skill"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
