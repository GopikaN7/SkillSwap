import React, { useEffect, useState } from "react";
import { MessageSquare, TrendingUp, MessagesSquare, Flag, ArrowLeftRight, ArrowRight } from "lucide-react";
import { adminFetch } from "./adminApi";
import { SERVER_URL } from "../../config.js";

function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString([], { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function AdminChats() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Conversation review (only when admin explicitly opens it)
  const [convo, setConvo] = useState(null); // {userA,userB}
  const [messages, setMessages] = useState([]);
  const [convoLoading, setConvoLoading] = useState(false);

  const load = async () => {
    setLoading(true); setError("");
    try {
      const res = await adminFetch("/admin/chats/stats");
      setData(res);
    } catch (e) {
      setError(e.message || "Unable to load chat monitoring data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openConversation = async (userA, userB) => {
    setConvo({ userA, userB });
    setMessages([]);
    setConvoLoading(true);
    setError("");
    try {
      const res = await adminFetch(`/admin/chats/conversation/${userA._id}/${userB._id}?limit=120`);
      setMessages(res.messages || []);
    } catch (e) {
      setError(e.message || "Unable to load conversation.");
    } finally {
      setConvoLoading(false);
    }
  };

  const stats = data?.stats || {};
  const conversations = data?.conversations || [];
  const recent = data?.recentActivity || [];

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Chat Monitoring</h1>
          <p className="admin-page-sub">Privacy-safe activity overview. Message content is only shown when you open a specific conversation for investigation.</p>
        </div>
        <button className="admin-btn ghost" onClick={load} disabled={loading}>{loading ? "Refreshing..." : "Refresh"}</button>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {notice && <div className="admin-alert success">{notice}</div>}

      {loading && !data ? (
        <div className="admin-panel"><div className="admin-inline-loading"><div className="admin-spinner" style={{margin:"0 auto 10px"}} />Loading chat stats...</div></div>
      ) : (
        <>
          <div className="admin-stats-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
            <div className="admin-stat-card">
              <div className="admin-stat-icon blue"><MessageSquare size={20} aria-hidden="true" /></div>
              <div><div className="admin-stat-label">Total Messages</div><div className="admin-stat-value">{stats.totalMessages ?? 0}</div><div className="admin-stat-note">All-time platform messages</div></div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon green"><TrendingUp size={20} aria-hidden="true" /></div>
              <div><div className="admin-stat-label">Messages Today</div><div className="admin-stat-value">{stats.messagesToday ?? 0}</div><div className="admin-stat-note">Sent since midnight</div></div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon purple"><MessagesSquare size={20} aria-hidden="true" /></div>
              <div><div className="admin-stat-label">Active Conversations</div><div className="admin-stat-value">{stats.totalConversations ?? 0}</div><div className="admin-stat-note">Recent conversation pairs</div></div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon rose"><Flag size={20} aria-hidden="true" /></div>
              <div><div className="admin-stat-label">Chat Reports</div><div className="admin-stat-value">{stats.reportedChatReports ?? 0}</div><div className="admin-stat-note">Reports marked as chat</div></div>
            </div>
          </div>

          <div className="admin-grid-2-equal">
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2 className="admin-panel-title">Recent Conversations</h2>
                  <p className="admin-panel-sub">Summary only (no message content). Open for investigation if needed.</p>
                </div>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Participants</th>
                      <th>Messages</th>
                      <th>Last Activity</th>
                      <th>Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conversations.length === 0 ? (
                      <tr><td colSpan="4" className="admin-empty">No conversations found.</td></tr>
                    ) : conversations.map((c, idx) => (
                      <tr key={idx}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{c.userA?.fullName || "User"} ↔ {c.userB?.fullName || "User"}</div>
                          <div className="muted">{c.userA?.email || ""} / {c.userB?.email || ""}</div>
                        </td>
                        <td>{c.messageCount}</td>
                        <td>{formatDate(c.lastMessageAt)}</td>
                        <td>
                          <button className="admin-btn ghost sm" onClick={() => openConversation(c.userA, c.userB)}>
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2 className="admin-panel-title">Recent Message Activity</h2>
                  <p className="admin-panel-sub">Metadata only (content hidden for privacy)</p>
                </div>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>From <ArrowRight size={12} aria-hidden="true" style={{verticalAlign:'middle'}} /> To</th>
                      <th>Type</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.length === 0 ? (
                      <tr><td colSpan="3" className="admin-empty">No recent messages.</td></tr>
                    ) : recent.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{m.sender?.fullName || "User"} <ArrowRight size={12} aria-hidden="true" style={{verticalAlign:'middle'}} /> {m.receiver?.fullName || "User"}</div>
                        </td>
                        <td><span className={`admin-badge ${m.hasAttachment ? "blue" : "gray"}`}>{m.messageType || "text"}</span></td>
                        <td className="muted">{formatDate(m.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="admin-panel" style={{ marginTop: 4 }}>
            <div className="admin-panel-head">
              <div>
                <h2 className="admin-panel-title">Handle Reported Conversations</h2>
                <p className="admin-panel-sub">Go to the Reports page to review and resolve chat reports. Use “Review” above only when investigating a specific case.</p>
              </div>
              <a className="admin-btn primary" href="/admin/reports" onClick={(e) => { e.preventDefault(); window.location.assign("/admin/reports"); }}>Open Reports</a>
            </div>
          </div>
        </>
      )}

      {convo && (
        <div className="admin-modal-backdrop" onClick={() => setConvo(null)}>
          <div className="admin-modal" style={{ width: "min(860px, 100%)" }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h2 className="admin-modal-title">Conversation Review</h2>
                <p className="admin-page-sub" style={{ marginTop: 4 }}>
                  {convo.userA?.fullName} ↔ {convo.userB?.fullName} (shown for admin investigation only)
                </p>
              </div>
              <button className="admin-btn ghost sm" onClick={() => setConvo(null)}>Close</button>
            </div>
            <div className="admin-modal-body" style={{ maxHeight: 480, overflowY: "auto", background: "#fafafe" }}>
              {convoLoading ? (
                <div className="admin-inline-loading">Loading conversation...</div>
              ) : messages.length === 0 ? (
                <div className="admin-empty">No messages found.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {messages.map((m) => (
                    <div key={m._id} style={{ background: "#fff", border: "1px solid #eceef5", borderRadius: 10, padding: "10px 12px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 6 }}>
                        <strong style={{ fontSize: 13, color: "#2f3550" }}>{m.sender?.fullName || "User"}</strong>
                        <span className="muted" style={{ fontSize: 11 }}>{formatDate(m.createdAt)}</span>
                      </div>
                      <div style={{ fontSize: 14, color: "#3a4057", whiteSpace: "pre-wrap" }}>
                        {m.messageType === "text" ? (m.message || <span className="muted">[empty]</span>) : (
                          <span>
                            [{m.messageType}] {m.fileName || "Attachment"}{" "}
                            {m.fileUrl ? <a href={`${SERVER_URL}${m.fileUrl}`} target="_blank" rel="noreferrer">Open file</a> : null}
                            {m.message ? <div style={{ marginTop: 6 }}>{m.message}</div> : null}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


