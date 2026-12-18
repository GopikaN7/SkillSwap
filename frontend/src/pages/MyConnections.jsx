
import { API_URL } from "../config.js";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, MessageCircle, Handshake } from "lucide-react";
import "./MyConnections.css";

function MyConnections() {
    const navigate = useNavigate();

    const [connections, setConnections] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const token = localStorage.getItem("skillswapToken");

    useEffect(() => {
        const fetchConnections = async () => {
            try {
                if (!token) {
                    navigate("/login", { replace: true });
                    return;
                }

                const response = await fetch(
                    `${API_URL}/connections/accepted`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (response.status === 401) {
                    localStorage.removeItem("skillswapToken");
                    localStorage.removeItem("skillswapUser");
                    navigate("/login", { replace: true });
                    return;
                }

                if (!response.ok) {
                    throw new Error(
                        data.message || "Unable to load connections."
                    );
                }

                setConnections(
                    Array.isArray(data.connections) ? data.connections : []
                );

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchConnections();
    }, []);

    return (
        <div className="my-connections-page">

            <header className="connections-header">
                <h2>SkillSwap.</h2>

                <button onClick={() => navigate("/dashboard")}>
<ArrowLeft size={16} aria-hidden="true" /> Dashboard
        </button>
            </header>

            <section className="connections-banner">
                <span>YOUR LEARNING NETWORK</span>
                <h1>My Connections <Handshake size={26} className="banner-inline-icon" aria-hidden="true" /></h1>
                <p>Connect, communicate and learn together.</p>
            </section>

            <main className="connections-container">

                <div className="connections-title">
                    <h2>Connected Students</h2>
                    <span>{connections.length} Connections</span>
                </div>

                {loading ? (
                    <p className="connections-empty">
                        Loading connections...
                    </p>
                ) : error ? (
                    <p className="connections-empty">{error}</p>
                ) : connections.length === 0 ? (
                    <p className="connections-empty">
                        No accepted connections yet. Accept a request to get started!
                    </p>
                ) : (
                    <div className="connections-grid">

                        {connections.map((connection) => {
                            const person = connection.person;

                            if (!person) return null;

                            return (
                                <article
                                    className="connection-card"
                                    key={connection._id}
                                >
                                    <div className="connection-avatar">
                                        {person.fullName?.charAt(0).toUpperCase() || "U"}
                                    </div>

                                    <h3>{person.fullName}</h3>

                                    {person.department && (
                                        <p>{person.department}</p>
                                    )}

                                    {person.bio && (
                                        <p className="connection-bio">
                                            {person.bio}
                                        </p>
                                    )}

                                    {person.teachSkills && (
                                        <p>
                                            <strong>Teaches:</strong> {person.teachSkills}
                                        </p>
                                    )}

                                    {person.learnSkills && (
                                        <p>
                                            <strong>Wants to learn:</strong> {person.learnSkills}
                                        </p>
                                    )}

                                    <span className="connected-label">
<CheckCircle2 size={14} aria-hidden="true" /> Connected
                  </span>

                                    <button
                                        className="chat-now-btn"
                                        onClick={() => navigate(`/chat/${person._id}`)}
                                    >
                                        Chat Now <MessageCircle size={15} aria-hidden="true" />
                  </button>
                                </article>
                            );
                        })}

                    </div>
                )}

            </main>
        </div>
    );
}

export default MyConnections;


