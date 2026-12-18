
import { API_URL } from "../config.js";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, CalendarDays, MessageCircle, X } from "lucide-react";
import "./LearningPlans.css";

const API = API_URL;

function LearningPlans() {
  const navigate = useNavigate();

  const [exchanges, setExchanges] = useState([]);
  const [plans, setPlans] = useState([]);
  const [formData, setFormData] = useState({});
  const [selectedExchangeId, setSelectedExchangeId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const token = localStorage.getItem("skillswapToken");

  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("skillswapUser") || "{}");
    } catch {
      return {};
    }
  })();

  const currentUserId = String(
    currentUser._id || currentUser.id || ""
  );

  const request = async (url, options = {}) => {
    const response = await fetch(`${API}${url}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong.");
    }

    return data;
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      if (!token) {
        throw new Error("Please login first.");
      }

      const [exchangeData, planData] = await Promise.all([
        request("/exchanges"),
        request("/learning-plans")
      ]);

      setExchanges(exchangeData.exchanges || []);
      setPlans(planData.plans || []);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateForm = (exchangeId, field, value) => {
    setFormData((previous) => ({
      ...previous,
      [exchangeId]: {
        ...previous[exchangeId],
        [field]: value
      }
    }));
  };

  // Both "accepted" and "in-progress" are active exchange states.
  const isActiveExchange = (exchange) =>
    ["accepted", "in-progress"].includes(exchange?.status);

  const activeExchanges = exchanges.filter(isActiveExchange);

  // CREATE LEARNING PLAN
  const createPlan = async (exchangeId) => {
    const form = formData[exchangeId] || {};

    const topics = (form.topics || "")
      .split("\n")
      .map((topic) => topic.trim())
      .filter(Boolean);

    if (!form.title?.trim() || topics.length === 0) {
      setMessage("Please enter a plan title and at least one topic.");
      return;
    }

    if (
      (form.sessionDate && !form.sessionTime) ||
      (!form.sessionDate && form.sessionTime)
    ) {
      setMessage(
        "Please choose both a session date and a session time, or leave both empty."
      );
      return;
    }

    try {
      setBusyId(exchangeId);
      setMessage("");

      const data = await request("/learning-plans", {
        method: "POST",
        body: JSON.stringify({
          exchangeId,
          title: form.title.trim(),
          topics,
          sessionDate: form.sessionDate || "",
          sessionTime: form.sessionTime || ""
        })
      });

      setMessage(data.message);

      setFormData((previous) => ({
        ...previous,
        [exchangeId]: {
          title: "",
          topics: "",
          sessionDate: "",
          sessionTime: ""
        }
      }));

      await loadData();

    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusyId("");
    }
  };

  // UPDATE TOPIC STATUS
  const toggleTopic = async (planId, topicId, completed) => {
    try {
      setBusyId(topicId);
      setMessage("");

      await request(
        `/learning-plans/${planId}/topics/${topicId}`,
        {
          method: "PUT",
          body: JSON.stringify({ completed })
        }
      );

      await loadData();

    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusyId("");
    }
  };

  // MARK THE WHOLE PLAN COMPLETE OR REOPEN IT
  const markPlanComplete = async (planId, completed) => {
    try {
      setBusyId(planId);
      setMessage("");

      const data = await request(
        `/learning-plans/${planId}/complete`,
        {
          method: "PUT",
          body: JSON.stringify({ completed })
        }
      );

      setMessage(data.message);
      await loadData();

    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusyId("");
    }
  };

  const getOtherPerson = (exchange) => {
    if (!exchange) return null;

    const requesterId = String(
      exchange.requester?._id || exchange.requester || ""
    );

    return requesterId === currentUserId
      ? exchange.receiver
      : exchange.requester;
  };

  const getOtherPersonId = (exchange) => {
    const person = getOtherPerson(exchange);

    return String(person?._id || person?.id || "");
  };

  const getProgress = (topics = []) => {
    if (!topics.length) return 0;

    const completed = topics.filter(
      (topic) => topic.completed
    ).length;

    return Math.round((completed / topics.length) * 100);
  };

  const formatSession = (date, time) => {
    if (!date && !time) return "No session scheduled";

    let dateLabel = date;

    if (date) {
      const parsed = new Date(`${date}T00:00:00`);

      if (!Number.isNaN(parsed.getTime())) {
        dateLabel = parsed.toLocaleDateString([], {
          year: "numeric",
          month: "short",
          day: "numeric"
        });
      }
    }

    if (date && time) return `${dateLabel} at ${time}`;
    if (date) return dateLabel;

    return time;
  };

  const hasPlan = (exchangeId) => {
    return plans.some(
      (plan) => String(plan.exchange?._id || plan.exchange) === String(exchangeId)
    );
  };

  const getPlan = (exchangeId) => {
    return plans.find(
      (plan) => String(plan.exchange?._id || plan.exchange) === String(exchangeId)
    );
  };

  // Plans are linked to an active exchange, then optionally narrowed to
  // one selected partner/exchange.
  const activeExchangeIds = new Set(
    activeExchanges.map((exchange) => String(exchange._id))
  );

  const visiblePlans = plans.filter((plan) => {
    const exchangeId = String(plan.exchange?._id || plan.exchange || "");

    if (!activeExchangeIds.has(exchangeId)) return false;

    if (selectedExchangeId) {
      return exchangeId === String(selectedExchangeId);
    }

    return true;
  });

  // Open the existing Socket.IO chat, scoped to this plan and its partner.
  const openPlanChat = (plan) => {
    const partnerId = getOtherPersonId(plan.exchange);

    if (!partnerId) {
      setMessage("Unable to identify the exchange partner for this plan.");
      return;
    }

    navigate(`/chat/${partnerId}?plan=${plan._id}`);
  };

  return (
    <div className="learning-page">

      <div className="learning-header">
        <p className="learning-label">YOUR LEARNING JOURNEY</p>
        <h1>Learning Plans</h1>
        <p>
          Organize your learning topics and track your progress
          with your exchange partner.
        </p>
      </div>

      {message && (
        <div className="learning-message">
          {message}
          <button onClick={() => setMessage("")} aria-label="Dismiss"><X size={16} aria-hidden="true" /></button>
        </div>
      )}

      {loading ? (
        <div className="learning-empty">Loading learning plans...</div>
      ) : error ? (
        <div className="learning-message learning-error">{error}</div>
      ) : (
        <>
          <section className="learning-section">
            <div className="learning-section-heading">
              <h2>Create a Learning Plan</h2>
              <p>
                Create a topic-wise plan for your active skill exchanges.
              </p>
            </div>

            {activeExchanges.length === 0 ? (
              <div className="learning-empty">
                <h3>No active exchanges</h3>
                <p>
                  An exchange must be accepted before you can create a
                  learning plan.
                </p>
              </div>
            ) : (
              <div className="learning-grid">
                {activeExchanges.map((exchange) => {
                  const person = getOtherPerson(exchange);
                  const existingPlan = getPlan(exchange._id);
                  const form = formData[exchange._id] || {};

                  return (
                    <div className="learning-card" key={exchange._id}>
                      <div className="learning-person">
                        <div className="learning-avatar">
                          {(person?.fullName || "U")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div>
                          <h3>{person?.fullName || "SkillSwap Member"}</h3>
                          <p>Active Skill Exchange</p>
                        </div>
                      </div>

                      <div className="learning-skills">
                        <p>
                          <strong>Teaching:</strong> {exchange.teachSkill}
                        </p>
                        <p>
                          <strong>Learning:</strong> {exchange.learnSkill}
                        </p>
                      </div>

                      {existingPlan ? (
                        <div className="plan-exists">
                          <span className="plan-complete-icon"><CheckCircle2 size={14} aria-hidden="true" /></span>
                          Learning plan already created
                        </div>
                      ) : (
                        <div className="learning-form">
                          <h4>Create Your Plan</h4>

                          <label>Plan Title</label>
                          <input
                            type="text"
                            placeholder="Example: JavaScript Learning"
                            value={form.title || ""}
                            onChange={(event) =>
                              updateForm(
                                exchange._id,
                                "title",
                                event.target.value
                              )
                            }
                          />

                          <label>Topics (one topic per line)</label>
                          <textarea
                            rows="5"
                            placeholder={
                              "Variables\nFunctions\nArrays\nDOM\nMini Project"
                            }
                            value={form.topics || ""}
                            onChange={(event) =>
                              updateForm(
                                exchange._id,
                                "topics",
                                event.target.value
                              )
                            }
                          />

                          <label>Session Date (optional)</label>
                          <input
                            type="date"
                            min={new Date().toLocaleDateString("en-CA")}
                            value={form.sessionDate || ""}
                            onChange={(event) =>
                              updateForm(
                                exchange._id,
                                "sessionDate",
                                event.target.value
                              )
                            }
                          />

                          <label>Session Time (optional)</label>
                          <input
                            type="time"
                            value={form.sessionTime || ""}
                            onChange={(event) =>
                              updateForm(
                                exchange._id,
                                "sessionTime",
                                event.target.value
                              )
                            }
                          />

                          <button
                            className="learning-create-button"
                            disabled={busyId === exchange._id}
                            onClick={() => createPlan(exchange._id)}
                          >
                            {busyId === exchange._id
                              ? "Creating..."
                              : "Create Learning Plan"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="learning-section">
            <div className="learning-section-heading learning-progress-heading">
              <div>
                <h2>Your Learning Progress</h2>
                <p>Track every topic as you complete it.</p>
              </div>

              {activeExchanges.length > 0 && (
                <div className="learning-filter">
                  <label htmlFor="learning-exchange-filter">
                    Filter by exchange / partner
                  </label>

                  <select
                    id="learning-exchange-filter"
                    value={selectedExchangeId}
                    onChange={(event) =>
                      setSelectedExchangeId(event.target.value)
                    }
                  >
                    <option value="">All active exchanges</option>

                    {activeExchanges.map((exchange) => {
                      const person = getOtherPerson(exchange);

                      return (
                        <option
                          key={exchange._id}
                          value={exchange._id}
                        >
                          {person?.fullName || "SkillSwap Member"} ·{" "}
                          {exchange.teachSkill} ↔ {exchange.learnSkill}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>

            {visiblePlans.length === 0 ? (
              <div className="learning-empty">
                <h3>
                  {selectedExchangeId
                    ? "No learning plan for this exchange"
                    : "No learning plans yet"}
                </h3>
                <p>
                  {selectedExchangeId
                    ? "Create a plan for this exchange above, then it will appear here."
                    : "Create your first plan from an active exchange."}
                </p>
              </div>
            ) : (
              <div className="learning-grid">
                {visiblePlans.map((plan) => {
                  const progress = getProgress(plan.topics);
                  const person = getOtherPerson(plan.exchange);
                  const partnerName =
                    person?.fullName || "SkillSwap Member";
                  const isCompleted = plan.status === "completed";

                  return (
                    <div className="learning-card" key={plan._id}>
                      <div className="plan-heading">
                        <div>
                          <h3>{plan.title}</h3>
                          <p className="plan-partner">
                            With {partnerName}
                          </p>
                          <p>
                            Created by {plan.createdBy?.fullName || "Student"}
                          </p>
                        </div>

                        <span
                          className={
                            isCompleted
                              ? "plan-status completed"
                              : "plan-status active"
                          }
                        >
                          {isCompleted ? "Completed" : "Pending"}
                        </span>
                      </div>

                      <div className="plan-meta">
                        {plan.exchange?.teachSkill && (
                          <p>
                            <strong>Exchange:</strong>{" "}
                            {plan.exchange.teachSkill} ↔{" "}
                            {plan.exchange.learnSkill}
                          </p>
                        )}

                        <p className="plan-session">
                          <strong><CalendarDays size={14} aria-hidden="true" /> Session:</strong>{" "}
                          {formatSession(
                            plan.sessionDate,
                            plan.sessionTime
                          )}
                        </p>
                      </div>

                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${progress}%` }}
                        />
                      </div>

                      <p className="progress-caption">
                        {plan.topics.filter((topic) => topic.completed).length}
                        {" "}of {plan.topics.length} topics completed
                        {" · "}
                        <span className="progress-number-inline">
                          {progress}%
                        </span>
                      </p>

                      <div className="topic-list">
                        {plan.topics.map((topic) => (
                          <label
                            className="topic-item"
                            key={topic._id}
                          >
                            <input
                              type="checkbox"
                              checked={topic.completed}
                              disabled={
                                busyId === topic._id || isCompleted
                              }
                              onChange={(event) =>
                                toggleTopic(
                                  plan._id,
                                  topic._id,
                                  event.target.checked
                                )
                              }
                            />

                            <span className={
                              topic.completed ? "topic-completed" : ""
                            }>
                              {topic.name}
                            </span>
                          </label>
                        ))}
                      </div>

                      {isCompleted ? (
                        <div className="plan-completed">
                          <CheckCircle2 size={16} aria-hidden="true" /> Learning plan completed!
                        </div>
                      ) : progress === 100 ? (
                        <p className="plan-hint">
                          All topics are done. Mark the plan complete
                          when you are finished.
                        </p>
                      ) : null}

                      <div className="plan-actions">
                        <button
                          type="button"
                          className="plan-chat-button"
                          onClick={() => openPlanChat(plan)}
                        >
                          <MessageCircle size={14} aria-hidden="true" /> Chat about this plan
                        </button>

                        {isCompleted ? (
                          <button
                            type="button"
                            className="plan-reopen-button"
                            disabled={busyId === plan._id}
                            onClick={() =>
                              markPlanComplete(plan._id, false)
                            }
                          >
                            {busyId === plan._id
                              ? "Updating..."
                              : "Reopen Plan"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="plan-complete-button"
                            disabled={
                              busyId === plan._id || progress < 100
                            }
                            onClick={() =>
                              markPlanComplete(plan._id, true)
                            }
                          >
                            {busyId === plan._id
                              ? "Updating..."
                              : "Mark Plan Complete"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default LearningPlans;


