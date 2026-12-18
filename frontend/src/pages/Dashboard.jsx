
import { API_URL } from "../config.js";
import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Users,
  ArrowLeftRight,
  CheckCircle2,
  Search,
  Sparkles,
  Inbox,
  Sprout,
  ArrowRight,
  X
} from "lucide-react";
import "./Dashboard.css";
import { useNavigate } from "react-router-dom";
import NotificationBell from "../components/NotificationBell.jsx";

function Dashboard() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [mySkills, setMySkills] = useState([]);
  const [allSkills, setAllSkills] = useState([]);
  const [connections, setConnections] = useState([]);
  const [exchanges, setExchanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const user = JSON.parse(localStorage.getItem("skillswapUser") || "{}");
  const token = localStorage.getItem("skillswapToken");

  const userName = user.fullName || "User";
  const firstLetter = userName.charAt(0).toUpperCase();

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      };

      try {
        setLoading(true);
        setError("");

        const results = await Promise.allSettled([
          fetch(`${API_URL}/skills/my-skills`, { headers }),
          fetch(`${API_URL}/skills`, { headers }),
          fetch(`${API_URL}/connections/accepted`, { headers }),
          fetch(`${API_URL}/exchanges`, { headers })
        ]);

        const readResponse = async (result, key) => {
          if (result.status !== "fulfilled") {
            throw new Error("Unable to connect to the server.");
          }

          if (!result.value.ok) {
            throw new Error(`Unable to load ${key}.`);
          }

          return result.value.json();
        };

        const [
          mySkillsData,
          allSkillsData,
          connectionsData,
          exchangesData
        ] = await Promise.all([
          readResponse(results[0], "your skills"),
          readResponse(results[1], "available skills"),
          readResponse(results[2], "connections"),
          readResponse(results[3], "exchanges")
        ]);

        setMySkills(mySkillsData.skills || []);
        setAllSkills(allSkillsData.skills || []);
        setConnections(connectionsData.connections || []);
        setExchanges(exchangesData.exchanges || []);

      } catch (err) {
        console.error("Dashboard Error:", err);
        setError(err.message || "Unable to load dashboard data.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [token, navigate]);

  const completedExchanges = exchanges.filter(
    (exchange) => exchange.status === "completed"
  );

  const activeExchanges = exchanges.filter(
    (exchange) => exchange.status === "in-progress"
  );

  const pendingExchanges = exchanges.filter(
    (exchange) => exchange.status === "pending"
  );

  const filteredSkills = allSkills.filter((skill) =>
    (skill.name || "").toLowerCase().includes(search.toLowerCase())
  );

  const handleLogout = () => {
    localStorage.removeItem("skillswapToken");
    localStorage.removeItem("skillswapUser");
    navigate("/login", { replace: true });
  };

  const getOtherPerson = (exchange) => {
    const requester = exchange.requester;
    const receiver = exchange.receiver;

    if (
      requester?._id === user._id ||
      requester?._id === user.userId
    ) {
      return receiver?.fullName || "Student";
    }

    return requester?.fullName || "Student";
  };

  const getStatusClass = (status) => {
    if (status === "completed") return "status-completed";
    if (status === "in-progress") return "status-active";
    if (status === "pending") return "status-pending";
    return "";
  };

  return (
    <div className="dashboard">

      <main className="main-content">

        {/* TOPBAR */}
        <header className="topbar">
          <div>
            <h3>Dashboard</h3>
            <p className="topbar-subtitle">
              Your learning space
            </p>
          </div>

          <div className="profile">
            <NotificationBell />

            <span className="welcome-user">
              Welcome, {userName}!
            </span>

            <div className="avatar">
              {firstLetter}
            </div>
          </div>
        </header>

        {/* WELCOME SECTION */}
        <section className="welcome">
          <div className="welcome-text">
            <p className="welcome-label">
              WELCOME TO SKILLSWAP
            </p>

            <h1>Learn. Share. Grow.</h1>

            <p className="welcome-description">
              Every skill you share creates an opportunity.
              Discover new skills and grow together.
            </p>

            <button onClick={() => navigate("/learn-skills")}>
              <span>Explore Skills</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="welcome-icon" aria-hidden="true">
            <Sparkles size={56} />
          </div>
        </section>

        {/* ERROR */}
        {error && (
          <div className="dashboard-error">
            {error} Please check whether your backend server is running.
          </div>
        )}

        {/* STATISTICS */}
        <section className="stats-section">

          <div className="stats-heading">
            <div>
              <h2>Your Overview</h2>
              <p>Live statistics from your SkillSwap account</p>
            </div>

            {loading && (
              <span className="loading-label">
                Loading...
              </span>
            )}
          </div>

          <div className="stats-grid">

            <div className="stat-card stat-purple">
              <div className="stat-top">
                <span className="stat-icon"><BookOpen size={22} aria-hidden="true" /></span>
                <span className="stat-caption">MY SKILLS</span>
              </div>
              <h2>{loading ? "—" : mySkills.length}</h2>
              <p>Skills you are sharing</p>
              <button onClick={() => navigate("/profile")}>
                Manage skills <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="stat-card stat-orange">
              <div className="stat-top">
                <span className="stat-icon"><Users size={22} aria-hidden="true" /></span>
                <span className="stat-caption">CONNECTIONS</span>
              </div>
              <h2>{loading ? "—" : connections.length}</h2>
              <p>Students connected with you</p>
              <button onClick={() => navigate("/find-people")}>
                Find people <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="stat-card stat-pink">
              <div className="stat-top">
                <span className="stat-icon"><ArrowLeftRight size={22} aria-hidden="true" /></span>
                <span className="stat-caption">TOTAL EXCHANGES</span>
              </div>
              <h2>{loading ? "—" : exchanges.length}</h2>
              <p>All your exchange requests</p>
              <button onClick={() => navigate("/exchanges")}>
                View exchanges <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="stat-card stat-green">
              <div className="stat-top">
                <span className="stat-icon"><CheckCircle2 size={22} aria-hidden="true" /></span>
                <span className="stat-caption">COMPLETED</span>
              </div>
              <h2>{loading ? "—" : completedExchanges.length}</h2>
              <p>Successfully completed</p>
              <button onClick={() => navigate("/exchanges")}>
                View progress <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

          </div>
        </section>

        {/* PROGRESS */}
        <section className="progress-strip">

          <div className="progress-item">
            <span className="progress-dot active-dot"></span>
            <div>
              <strong>{loading ? "—" : activeExchanges.length}</strong>
              <p>Active exchanges</p>
            </div>
          </div>

          <div className="progress-divider"></div>

          <div className="progress-item">
            <span className="progress-dot pending-dot"></span>
            <div>
              <strong>{loading ? "—" : pendingExchanges.length}</strong>
              <p>Pending requests</p>
            </div>
          </div>

          <div className="progress-divider"></div>

          <div className="progress-item">
            <span className="progress-dot completed-dot"></span>
            <div>
              <strong>{loading ? "—" : completedExchanges.length}</strong>
              <p>Completed exchanges</p>
            </div>
          </div>

        </section>

        {/* SEARCH */}
        <section className="search-section">
          <h2 className="section-title">Discover Skills</h2>

          <p className="section-subtitle">
            Search skills shared by students in the community.
          </p>

          <div className="search-box">
            <Search size={18} className="search-box-icon" aria-hidden="true" />

            <input
              type="text"
              placeholder="Search for skills..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {search && (
              <button
                className="clear-search"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          {search.trim() !== "" && (
            <div className="dashboard-search-results">

              {filteredSkills.length > 0 ? (
                filteredSkills.map((skill) => (
                  <div
                    key={skill._id}
                    className="dashboard-search-item"
                    onClick={() => navigate("/learn-skills")}
                  >
                    <span className="search-result-name"><BookOpen size={14} aria-hidden="true" /> {skill.name}</span>
                    <small>
                      {skill.user?.fullName || "SkillSwap student"}
                    </small>
                  </div>
                ))
              ) : (
                <p className="no-search-results">
                  No skills found! Try another search.
                </p>
              )}

            </div>
          )}
        </section>

        {/* OPPORTUNITIES */}
        <section className="opportunities-section">

          <h2 className="section-title">
            Explore Your Opportunities
          </h2>

          <p className="section-subtitle">
            Take the next step in your learning journey.
          </p>

          <div className="card-container">

            <div className="skill-card purple">
              <div className="card-icon"><BookOpen size={28} aria-hidden="true" /></div>
              <h3>Learn Skills</h3>
              <p className="card-description purple-text">
                Discover new skills and learn from fellow students.
              </p>
              <button onClick={() => navigate("/learn-skills")}>
                Explore <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="skill-card orange">
              <div className="card-icon"><Users size={28} aria-hidden="true" /></div>
              <h3>Find People</h3>
              <p className="card-description orange-text">
                Connect with students who have skills you want to learn.
              </p>
              <button onClick={() => navigate("/find-people")}>
                Find People <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="skill-card pink">
              <div className="card-icon"><ArrowLeftRight size={28} aria-hidden="true" /></div>
              <h3>My Exchanges</h3>
              <p className="card-description pink-text">
                Follow your learning exchanges and track your progress.
              </p>
              <button onClick={() => navigate("/exchanges")}>
                View Exchanges <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="skill-card purple">
              <div className="card-icon"><Inbox size={28} aria-hidden="true" /></div>
              <h3>Received Requests</h3>
              <p className="card-description purple-text">
                Check students who want to connect with you.
              </p>
              <button onClick={() => navigate("/received-requests")}>
                View Requests <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

          </div>
        </section>

        {/* RECENT EXCHANGES */}
        <section className="recent-section">

          <div className="recent-heading">
            <div>
              <h2 className="section-title">
                Recent Exchanges
              </h2>

              <p className="section-subtitle">
                Keep track of your latest learning activity.
              </p>
            </div>

            <button
              className="view-all-btn"
              onClick={() => navigate("/exchanges")}
            >
              View all <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          {loading ? (
            <div className="empty-state">
              Loading your exchanges...
            </div>
          ) : exchanges.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon"><Sprout size={36} aria-hidden="true" /></span>
              <h3>Your learning journey starts here!</h3>

              <p>
                You don't have any exchanges yet.
                Connect with a student and start sharing skills.
              </p>

              <button onClick={() => navigate("/find-people")}>
                Find Students <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="recent-list">

              {exchanges.slice(0, 4).map((exchange) => (
                <div className="recent-exchange" key={exchange._id}>

                  <div className="recent-exchange-icon">
                    <ArrowLeftRight size={18} aria-hidden="true" />
                  </div>

                  <div className="recent-exchange-info">
                    <strong>{getOtherPerson(exchange)}</strong>

                    <p>
                      {(() => {
                        const isRequester = String(exchange.requester?._id || exchange.requester) === String(user._id || user.id || "");
                        const teaching = isRequester ? exchange.teachSkill : exchange.learnSkill;
                        const learning = isRequester ? exchange.learnSkill : exchange.teachSkill;
                        return `${teaching} ↔ ${learning}`;
                      })()}
                    </p>
                  </div>

                  <span
                    className={`exchange-status ${getStatusClass(exchange.status)}`}
                  >
                    {exchange.status || "Unknown"}
                  </span>

                </div>
              ))}

            </div>
          )}

        </section>

        <footer>
          Made for learners, built for sharing.
        </footer>

      </main>
    </div>
  );
}

export default Dashboard;


