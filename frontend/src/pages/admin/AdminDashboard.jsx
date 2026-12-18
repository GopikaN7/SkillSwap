import React, { useEffect, useState } from "react";
import { Users, Puzzle, ArrowLeftRight, Handshake, Clock3, CheckCircle2, MessageSquare, Flag } from "lucide-react";
import { adminFetch } from "./adminApi";

function StatCard({ icon: Icon, label, value, note, tone = "purple" }) {
  return (
    <div className="admin-stat-card">
      <div className={`admin-stat-icon ${tone}`}><Icon size={20} aria-hidden="true" /></div>
      <div>
        <div className="admin-stat-label">{label}</div>
        <div className="admin-stat-value">{value ?? "—"}</div>
        {note && <div className="admin-stat-note">{note}</div>}
      </div>
    </div>
  );
}

function formatDate(d) {
  if (!d) return "";
  const dt = new Date(d);
  return dt.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await adminFetch("/admin/stats");
      setData(res);
    } catch (e) {
      setError(e.message || "Unable to load dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const stats = data?.stats || {};
  const charts = data?.charts || {};
  const activities = data?.recentActivities || [];
  const maxDay = Math.max(1, ...(charts.studentsLast7Days || []).map((d) => d.count));
  const maxExchange = Math.max(1, ...(charts.exchangeStatus || []).map((d) => d.value));
  const maxConn = Math.max(1, ...(charts.connectionStatus || []).map((d) => d.value));

  const barTone = (name) => {
    const n = (name || "").toLowerCase();
    if (n.includes("complete") || n.includes("accept")) return "green";
    if (n.includes("pending") || n.includes("progress")) return "amber";
    if (n.includes("reject")) return "rose";
    return "blue";
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Dashboard Overview</h1>
          <p className="admin-page-sub">Live platform statistics from your SkillSwap database.</p>
        </div>
        <button className="admin-btn ghost" onClick={load} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && <div className="admin-alert error">{error}</div>}

      {loading && !data ? (
        <div className="admin-panel"><div className="admin-inline-loading"><div className="admin-spinner" style={{margin:"0 auto 10px"}} />Loading dashboard...</div></div>
      ) : (
        <>
          <div className="admin-stats-grid">
            <StatCard icon={Users} label="Total Students" value={stats.totalStudents} note={`${stats.blockedStudents || 0} blocked`} tone="purple" />
            <StatCard icon={Puzzle} label="Total Skills" value={stats.totalSkills} note="Skills listed by students" tone="blue" />
            <StatCard icon={ArrowLeftRight} label="Active Exchanges" value={stats.activeExchanges} note={`${stats.totalExchanges || 0} total exchanges`} tone="green" />
            <StatCard icon={Handshake} label="Total Connections" value={stats.totalConnections} note={`${stats.acceptedConnections || 0} accepted`} tone="teal" />
            <StatCard icon={Clock3} label="Pending Requests" value={stats.pendingConnections} note="Connection requests waiting" tone="amber" />
            <StatCard icon={CheckCircle2} label="Completed Exchanges" value={stats.completedExchanges} note="Successfully finished" tone="green" />
            <StatCard icon={MessageSquare} label="Messages" value={stats.totalMessages} note="Total chat messages" tone="blue" />
            <StatCard icon={Flag} label="Pending Reports" value={stats.pendingReports} note={`${stats.resolvedReports || 0} resolved`} tone="rose" />
          </div>

          <div className="admin-grid-2">
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2 className="admin-panel-title">New Students (Last 7 Days)</h2>
                  <p className="admin-panel-sub">Daily student registrations</p>
                </div>
              </div>
              <div className="admin-vchart">
                {(charts.studentsLast7Days || []).map((d) => (
                  <div className="admin-vcol" key={d.date}>
                    <div className="admin-vbar-wrap">
                      <div className="admin-vbar" style={{ height: `${Math.max(4, (d.count / maxDay) * 100)}%` }}>
                        <span>{d.count}</span>
                      </div>
                    </div>
                    <div className="admin-vlabel">{d.label}</div>
                  </div>
                ))}
                {(!charts.studentsLast7Days || charts.studentsLast7Days.length === 0) && (
                  <div className="admin-empty">No registration data yet.</div>
                )}
              </div>
            </div>

            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2 className="admin-panel-title">Recent Activity</h2>
                  <p className="admin-panel-sub">Latest platform events</p>
                </div>
              </div>
              <ul className="admin-activity-list">
                {activities.map((a) => (
                  <li className="admin-activity-item" key={a.id}>
                    <span className={`admin-activity-dot ${a.type || ""}`} />
                    <div>
                      <div className="admin-activity-text">{a.text}</div>
                      <div className="admin-activity-time">{formatDate(a.createdAt)}</div>
                    </div>
                  </li>
                ))}
                {activities.length === 0 && <li className="admin-empty">No recent activity.</li>}
              </ul>
            </div>
          </div>

          <div className="admin-grid-2-equal">
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2 className="admin-panel-title">Exchange Status</h2>
                  <p className="admin-panel-sub">Current exchange distribution</p>
                </div>
              </div>
              <div className="admin-chart">
                {(charts.exchangeStatus || []).map((item) => (
                  <div className="admin-bar-row" key={item.name}>
                    <div className="admin-bar-label">{item.name}</div>
                    <div className="admin-bar-track">
                      <div className={`admin-bar-fill ${barTone(item.name)}`} style={{ width: `${(item.value / maxExchange) * 100}%` }} />
                    </div>
                    <div className="admin-bar-value">{item.value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2 className="admin-panel-title">Connection Status</h2>
                  <p className="admin-panel-sub">Connection request outcomes</p>
                </div>
              </div>
              <div className="admin-chart">
                {(charts.connectionStatus || []).map((item) => (
                  <div className="admin-bar-row" key={item.name}>
                    <div className="admin-bar-label">{item.name}</div>
                    <div className="admin-bar-track">
                      <div className={`admin-bar-fill ${barTone(item.name)}`} style={{ width: `${(item.value / maxConn) * 100}%` }} />
                    </div>
                    <div className="admin-bar-value">{item.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
