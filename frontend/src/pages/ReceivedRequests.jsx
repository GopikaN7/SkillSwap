
import { API_URL } from "../config.js";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, MessageCircle, CheckCircle2, Users } from "lucide-react";
import "./ReceivedRequests.css";

function ReceivedRequests() {
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [acceptedConnections, setAcceptedConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const token = localStorage.getItem("skillswapToken");

  const handleUnauthorized = () => {
    localStorage.removeItem("skillswapToken");
    localStorage.removeItem("skillswapUser");
    navigate("/login", { replace: true });
  };

  const readResponse = async (response) => {
    const text = await response.text();

    try {
      return text ? JSON.parse(text) : {};
    } catch {
      throw new Error(
        "Server returned an invalid response. Please check the backend."
      );
    }
  };

  // FETCH PENDING REQUESTS
  const fetchRequests = async () => {
    const response = await fetch(
      `${API_URL}/connections/received`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const data = await readResponse(response);

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    if (!response.ok) {
      throw new Error(data.message || "Unable to load requests.");
    }

    setRequests(Array.isArray(data.requests) ? data.requests : []);
  };

  // FETCH ACCEPTED CONNECTIONS
  const fetchAcceptedConnections = async () => {
    const response = await fetch(
      `${API_URL}/connections/accepted`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const data = await readResponse(response);

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to load accepted connections."
      );
    }

    setAcceptedConnections(
      Array.isArray(data.connections) ? data.connections : []
    );
  };

  // LOAD BOTH SECTIONS
  const loadConnections = async () => {
    try {
      setLoading(true);
      setError("");

      await Promise.all([
        fetchRequests(),
        fetchAcceptedConnections()
      ]);

    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    loadConnections();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ACCEPT OR REJECT
  const handleRequest = async (requestId, status) => {
    try {
      setBusyId(requestId);
      setMessage("");
      setError("");

      const response = await fetch(
        `${API_URL}/connections/${requestId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ status })
        }
      );

      const data = await readResponse(response);

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to update request.");
      }

      setRequests((previous) =>
        previous.filter((request) => request._id !== requestId)
      );

      if (status === "accepted") {
        await fetchAcceptedConnections();
      }

      setMessage(`Request ${status} successfully!`);

    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusyId(null);
    }
  };

  // DISCONNECT CONNECTION
  const handleDeleteConnection = async (connectionId, personName) => {
    const confirmed = window.confirm(
      `Are you sure you want to remove ${personName} from your connections?`
    );

    if (!confirmed) return;

    try {
      setBusyId(connectionId);
      setMessage("");
      setError("");

      const response = await fetch(
        `${API_URL}/connections/${connectionId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await readResponse(response);

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to disconnect connection."
        );
      }

      setAcceptedConnections((previous) =>
        previous.filter(
          (connection) => connection._id !== connectionId
        )
      );

      setMessage(data.message || "Connection disconnected successfully!");

    } catch (err) {
      setError(err.message || "Unable to disconnect connection.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="received-page">

      <header className="received-header">
        <h2>SkillSwap.</h2>

        <button onClick={() => navigate("/dashboard")}>
          <ArrowLeft size={16} aria-hidden="true" /> Dashboard
        </button>
      </header>

      <section className="received-banner">
        <span>YOUR COMMUNITY</span>
        <h1>Connection Requests</h1>
        <p>Manage your skill-learning connections.</p>
      </section>

      <main className="received-container">

        {message && (
          <p className="received-message" role="status">
            {message}
          </p>
        )}

        {error && (
          <p className="received-error" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p className="received-empty">Loading connections...</p>
        ) : (
          <>

            {/* PENDING REQUESTS */}
            <section className="connection-section">

              <div className="received-title">
                <h2>Pending Requests</h2>
                <span>{requests.length} Pending</span>
              </div>

              {requests.length === 0 ? (
                <p className="received-empty">
                  No pending connection requests.
                </p>
              ) : (
                <div className="received-list">

                  {requests.map((request) => {
                    const person = request.sender;

                    if (!person) return null;

                    return (
                      <article
                        className="received-card"
                        key={request._id}
                      >

                        <div className="received-avatar">
                          {person.fullName?.charAt(0).toUpperCase() || "U"}
                        </div>

                        <div className="received-details">
                          <h3>{person.fullName}</h3>

                          {person.department && (
                            <p>{person.department}</p>
                          )}

                          {person.bio && <p>{person.bio}</p>}

                          {person.teachSkills && (
                            <p>
                              <strong>Skills:</strong> {person.teachSkills}
                            </p>
                          )}

                          {person.learnSkills && (
                            <p>
                              <strong>Wants to learn:</strong>{" "}
                              {person.learnSkills}
                            </p>
                          )}

                          <span className="pending-label">
                            Pending request
                          </span>
                        </div>

                        <div className="received-actions">

                          <button
                            className="accept-btn"
                            disabled={busyId === request._id}
                            onClick={() =>
                              handleRequest(request._id, "accepted")
                            }
                          >
                            {busyId === request._id
                              ? "Please wait..."
                              : "Accept"}
                          </button>

                          <button
                            className="reject-btn"
                            disabled={busyId === request._id}
                            onClick={() =>
                              handleRequest(request._id, "rejected")
                            }
                          >
                            Reject
                          </button>

                        </div>

                      </article>
                    );
                  })}

                </div>
              )}
            </section>

            {/* ACCEPTED CONNECTIONS */}
            <section className="connection-section accepted-section">

              <div className="received-title">
                <h2>My Accepted Connections</h2>
                <span>{acceptedConnections.length} Connected</span>
              </div>

              {acceptedConnections.length === 0 ? (
                <p className="received-empty">
                  No accepted connections yet.
                </p>
              ) : (
                <div className="received-list">

                  {acceptedConnections.map((connection) => {
                    const person = connection.person;

                    if (!person) return null;

                    return (
                      <article
                        className="received-card accepted-card"
                        key={connection._id}
                      >

                        <div className="received-avatar">
                          {person.fullName?.charAt(0).toUpperCase() || "U"}
                        </div>

                        <div className="received-details">
                          <h3>{person.fullName}</h3>

                          {person.department && (
                            <p>{person.department}</p>
                          )}

                          {person.bio && <p>{person.bio}</p>}

                          {person.teachSkills && (
                            <p>
                              <strong>Skills:</strong> {person.teachSkills}
                            </p>
                          )}

                          {person.learnSkills && (
                            <p>
                              <strong>Wants to learn:</strong>{" "}
                              {person.learnSkills}
                            </p>
                          )}

                          <span className="accepted-label">
                            <CheckCircle2 size={14} aria-hidden="true" /> Connected
                          </span>
                        </div>

                        <div className="received-actions">

                          <button
                            className="chat-btn"
                            onClick={() =>
                              navigate(`/chat/${person._id}`)
                            }
                          >
                            <MessageCircle size={15} aria-hidden="true" /> Chat Now
                          </button>

                          <button
                            className="delete-connection-btn"
                            disabled={busyId === connection._id}
                            onClick={() =>
                              handleDeleteConnection(
                                connection._id,
                                person.fullName || "this student"
                              )
                            }
                          >
                            {busyId === connection._id
                              ? "Disconnecting..."
                              : "Disconnect"}
                          </button>

                        </div>

                      </article>
                    );
                  })}

                </div>
              )}
            </section>

          </>
        )}

      </main>
    </div>
  );
}

export default ReceivedRequests;


