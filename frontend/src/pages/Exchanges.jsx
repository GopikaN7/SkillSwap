
import { API_URL } from "../config.js";
import React, { useEffect, useState } from "react";
import { MessageCircle, Star, X, ArrowRight, CheckCircle2 } from "lucide-react";
import "./Exchanges.css";
import { useNavigate } from "react-router-dom";

const API = API_URL;

function Exchanges() {
  const navigate = useNavigate();

  const [connections, setConnections] = useState([]);
  const [exchanges, setExchanges] = useState([]);
  const [mySkills, setMySkills] = useState([]);
  const [allSkills, setAllSkills] = useState([]);

  const [skillForms, setSkillForms] = useState({});
  const [storedFormsLoaded, setStoredFormsLoaded] = useState(false);

  const [reviewForms, setReviewForms] = useState({});
  const [unreadCounts, setUnreadCounts] = useState({});
  const [totalUnread, setTotalUnread] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [busyId, setBusyId] = useState("");
  const [reviewBusyId, setReviewBusyId] = useState("");

  const token = localStorage.getItem("skillswapToken");

  const currentUser = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("skillswapUser") || "{}"
      );
    } catch {
      return {};
    }
  })();

  const currentUserId = String(
    currentUser._id || currentUser.id || ""
  );

  // GET ID
  const getId = (value) => {
    if (!value) return "";

    if (typeof value === "object") {
      return String(value._id || value.id || "");
    }

    return String(value);
  };

  // GET SKILLS
  const getSkills = (skills) => {
    if (!skills) return [];

    if (Array.isArray(skills)) {
      return skills
        .map((skill) => String(skill).trim())
        .filter(Boolean);
    }

    return String(skills)
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);
  };

  // REMOVE DUPLICATE SKILLS
  const getSkillNames = (values) => {
    const unique = new Map();

    values.forEach((value) => {
      const name = String(
        typeof value === "string"
          ? value
          : value?.name || ""
      ).trim();

      if (!name) return;

      const key = name.toLowerCase();

      if (!unique.has(key)) {
        unique.set(key, name);
      }
    });

    return Array.from(unique.values()).sort(
      (a, b) => a.localeCompare(b)
    );
  };

  // MY REGISTERED SKILLS ONLY
  const getMySkillOptions = () => {
    return getSkillNames(
      mySkills.map((skill) => skill.name)
    );
  };

  // PARTNER REGISTERED TEACHING SKILLS ONLY
  const getPartnerSkillOptions = (person) => {
    const personId = getId(person);

    return getSkillNames(
      allSkills
        .filter(
          (skill) => getId(skill.user) === personId
        )
        .map((skill) => skill.name)
    );
  };

  // API REQUEST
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
      throw new Error(
        data.message || "Something went wrong."
      );
    }

    return data;
  };

  // UNREAD MESSAGE COUNTS
  const fetchUnreadCounts = async () => {
    try {
      const data = await request(
        "/messages/unread/counts"
      );

      const counts = {};

      (data.unreadCounts || []).forEach((item) => {
        counts[String(item.senderId)] = item.count;
      });

      setUnreadCounts(counts);
      setTotalUnread(data.totalUnread || 0);

    } catch (err) {
      console.error("Unread count error:", err.message);
    }
  };

  const getUnreadCount = (personId) => {
    return unreadCounts[String(personId)] || 0;
  };

  // LOAD ALL DATA
  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      if (!token) {
        throw new Error(
          "Please login to view your exchanges."
        );
      }

      const [
        connectionData,
        exchangeData,
        mySkillsData,
        allSkillsData
      ] = await Promise.all([
        request("/connections/accepted"),
        request("/exchanges"),
        request("/skills/my-skills"),
        request("/skills")
      ]);

      const uniqueConnections = [];
      const seenUsers = new Set();

      (connectionData.connections || []).forEach(
        (connection) => {
          const person = connection.person;
          const personId = getId(person);

          if (
            personId &&
            !seenUsers.has(personId)
          ) {
            seenUsers.add(personId);
            uniqueConnections.push(connection);
          }
        }
      );

      setConnections(uniqueConnections);
      setExchanges(exchangeData.exchanges || []);

      setMySkills(mySkillsData.skills || []);
      setAllSkills(allSkillsData.skills || []);

      await fetchUnreadCounts();

    } catch (err) {
      setError(
        err.message || "Unable to load data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // RESTORE SAVED FORM SELECTIONS
  useEffect(() => {
    if (!currentUserId) return;

    try {
      const saved = JSON.parse(
        localStorage.getItem(
          `skillswapExchangeForms:${currentUserId}`
        ) || "{}"
      );

      if (saved && typeof saved === "object") {
        setSkillForms(saved);
      }
    } catch (err) {
      console.error("Form restore error:", err);
    }

    setStoredFormsLoaded(true);
  }, [currentUserId]);

  // SAVE FORM SELECTIONS
  useEffect(() => {
    if (!storedFormsLoaded || !currentUserId) return;

    try {
      localStorage.setItem(
        `skillswapExchangeForms:${currentUserId}`,
        JSON.stringify(skillForms)
      );
    } catch (err) {
      console.error("Form save error:", err);
    }
  }, [
    skillForms,
    storedFormsLoaded,
    currentUserId
  ]);

  // REFRESH UNREAD COUNTS
  useEffect(() => {
    if (!token) return;

    const interval = setInterval(() => {
      fetchUnreadCounts();
    }, 5000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // UPDATE SKILL FORM
  const updateSkillForm = (personId, field, value) => {
    setSkillForms((previous) => ({
      ...previous,
      [personId]: {
        ...previous[personId],
        [field]: value
      }
    }));
  };

  // SEND EXCHANGE REQUEST
  const sendExchangeRequest = async (personId) => {
    const form = skillForms[personId] || {};

    const person = connections.find(
      (connection) =>
        getId(connection.person) === personId
    )?.person;

    if (!person) {
      setMessage("Student not found.");
      return;
    }

    const mySkillOptions = getMySkillOptions();
    const partnerSkillOptions =
      getPartnerSkillOptions(person);

    if (mySkillOptions.length === 0) {
      setMessage(
        "Please add a skill to your profile first!"
      );
      return;
    }

    if (partnerSkillOptions.length === 0) {
      setMessage(
        "This student has not registered any teaching skills!"
      );
      return;
    }

    if (!mySkillOptions.includes(form.teachSkill)) {
      setMessage(
        "Please select a valid registered skill!"
      );
      return;
    }

    if (
      !partnerSkillOptions.includes(form.learnSkill)
    ) {
      setMessage(
        "Please select a valid skill from your partner!"
      );
      return;
    }

    try {
      setBusyId(personId);
      setMessage("");

      const data = await request("/exchanges", {
        method: "POST",
        body: JSON.stringify({
          receiverId: personId,
          teachSkill: form.teachSkill,
          learnSkill: form.learnSkill
        })
      });

      setMessage(
        data.message || "Exchange request sent!"
      );

      setSkillForms((previous) => ({
        ...previous,
        [personId]: {
          teachSkill: "",
          learnSkill: ""
        }
      }));

      await loadData();

    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusyId("");
    }
  };

  // ACCEPT OR REJECT EXCHANGE
  const respondToExchange = async (
    exchangeId,
    status
  ) => {
    try {
      setBusyId(exchangeId);
      setMessage("");

      const data = await request(
        `/exchanges/${exchangeId}/respond`,
        {
          method: "PUT",
          body: JSON.stringify({ status })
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

  // CONFIRM COMPLETION
  const confirmCompletion = async (exchangeId) => {
    try {
      setBusyId(exchangeId);
      setMessage("");

      const data = await request(
        `/exchanges/${exchangeId}/complete`,
        {
          method: "PUT"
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

  // UPDATE REVIEW FORM
  const updateReviewForm = (
    exchangeId,
    field,
    value
  ) => {
    setReviewForms((previous) => ({
      ...previous,
      [exchangeId]: {
        ...previous[exchangeId],
        [field]: value
      }
    }));
  };

  // SUBMIT REVIEW
  const submitReview = async (exchangeId) => {
    const form = reviewForms[exchangeId] || {};

    if (!form.rating) {
      setMessage("Please select a star rating.");
      return;
    }

    try {
      setReviewBusyId(exchangeId);
      setMessage("");

      const data = await request(
        `/exchanges/${exchangeId}/review`,
        {
          method: "POST",
          body: JSON.stringify({
            rating: Number(form.rating),
            feedback: form.feedback || ""
          })
        }
      );

      setMessage(
        data.message ||
        "Feedback submitted successfully!"
      );

      setReviewForms((previous) => ({
        ...previous,
        [exchangeId]: {
          rating: "",
          feedback: ""
        }
      }));

      await loadData();

    } catch (err) {
      setMessage(err.message);
    } finally {
      setReviewBusyId("");
    }
  };

  // CHAT
  const handleChat = (personId) => {
    if (!personId) return;
    navigate(`/chat/${personId}`);
  };

  // STATUS LABEL
  const getStatusLabel = (status) => {
    if (status === "in-progress") return "In Progress";
    if (status === "completed") return "Completed";
    if (status === "accepted") return "Accepted";

    return status?.charAt(0).toUpperCase() +
      status?.slice(1);
  };

  // CHAT BUTTON
  const renderChatButton = (personId) => {
    const count = getUnreadCount(personId);

    return (
      <button
        className="exchange-chat-button"
        onClick={() => handleChat(personId)}
        disabled={!personId}
      >
<MessageCircle size={15} aria-hidden="true" /> Chat Now

        {count > 0 && (
          <span className="unread-badge">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
    );
  };

  // REVIEW SECTION
  const renderReviewSection = (item, otherName) => {
    const reviews = item.reviews || [];

    const myReview = reviews.find(
      (review) =>
        getId(review.reviewer) === currentUserId
    );

    const form = reviewForms[item._id] || {};

    return (
      <div className="exchange-review-section">

        <div className="review-heading">
          <span></span>
          <h3>Rate Your Learning Experience</h3>
        </div>

        {myReview ? (
          <div className="review-submitted">
            <h4><CheckCircle2 size={16} aria-hidden="true" /> Feedback Submitted</h4>

            <p>
              Your rating: {Array.from({length: myReview.rating}).map((_,i)=><Star key={i} size={14} fill="currentColor" aria-hidden="true" />)}
            </p>

            {myReview.feedback && (
              <p className="submitted-feedback">
                {myReview.feedback}
              </p>
            )}
          </div>
        ) : (
          <div className="review-form">

            <p>
              How was your learning experience with {otherName}?
            </p>

            <div className="review-stars">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  className={
                    Number(form.rating) >= star
                      ? "review-star active"
                      : "review-star"
                  }
                  onClick={() =>
                    updateReviewForm(
                      item._id,
                      "rating",
                      star
                    )
                  }
                  aria-label={`Rate ${star} stars`}
                ><Star size={22} fill="currentColor" aria-hidden="true" /></button>
              ))}
            </div>

            <textarea
              className="review-textarea"
              placeholder="Write your feedback about this learning experience..."
              maxLength={500}
              value={form.feedback || ""}
              onChange={(event) =>
                updateReviewForm(
                  item._id,
                  "feedback",
                  event.target.value
                )
              }
            />

            <div className="review-character-count">
              {(form.feedback || "").length}/500
            </div>

            <button
              className="submit-review-button"
              disabled={reviewBusyId === item._id}
              onClick={() =>
                submitReview(item._id)
              }
            >
              {reviewBusyId === item._id
                ? "Submitting..."
                : "Submit Feedback"}
            </button>

          </div>
        )}

        <div className="other-reviews">
          <h4>
            Student Reviews ({reviews.length})
          </h4>

          {reviews.length === 0 ? (
            <p className="no-reviews">
              No reviews yet. Be the first to share your experience!
            </p>
          ) : (
            reviews.map((review, index) => (
              <div
                className="other-review"
                key={review._id || index}
              >
                <div className="other-review-header">
                  <strong>
                    {review.reviewer?.fullName || "Student"}
                  </strong>

                  <span>
                    {Array.from({length: review.rating}).map((_,i)=><Star key={i} size={13} fill="currentColor" aria-hidden="true" />)}
                  </span>
                </div>

                {review.feedback && (
                  <p>{review.feedback}</p>
                )}
              </div>
            ))
          )}
        </div>

      </div>
    );
  };

  return (
    <div className="exchanges-page">

      {/* HEADER */}
      <div className="exchanges-header">
        <p className="exchanges-label">
          YOUR SKILLSWAP NETWORK
        </p>

        <h1>My Exchanges</h1>

        <p>
          Connect with students, exchange knowledge and learn together.
        </p>

        {totalUnread > 0 && (
          <div className="unread-summary">
You have {totalUnread} unread message
            {totalUnread !== 1 ? "s" : ""}
          </div>
        )}
      </div>

      {/* MESSAGE */}
      {message && (
        <div className="exchange-message">
          {message}

          <button onClick={() => setMessage("")}>
            ×
          </button>
        </div>
      )}

      {/* LOADING */}
      {loading ? (
        <div className="exchange-message">
          Loading your exchanges...
        </div>
      ) : error ? (
        <div className="exchange-message exchange-error">
          {error}
        </div>
      ) : (
        <>

          {/* SUMMARY */}
          <div className="exchange-summary">

            <div>
              <h2>{connections.length}</h2>
              <p>Accepted Connections</p>
            </div>

            <div>
              <h2>
                {
                  exchanges.filter(
                    (item) => item.status === "pending"
                  ).length
                }
              </h2>
              <p>Pending Requests</p>
            </div>

            <div>
              <h2>
                {
                  exchanges.filter(
                    (item) => item.status === "in-progress"
                  ).length
                }
              </h2>
              <p>Ongoing Exchanges</p>
            </div>

            <div>
              <h2>
                {
                  exchanges.filter(
                    (item) => item.status === "completed"
                  ).length
                }
              </h2>
              <p>Completed Exchanges</p>
            </div>

          </div>

          {/* EXCHANGE REQUESTS */}
          <section className="exchange-workflow-section">

            <div className="exchange-section-heading">
              <div>
                <h2>Exchange Requests</h2>
                <p>
                  Track the requests you send and receive.
                </p>
              </div>
            </div>

            {exchanges.length === 0 ? (
              <div className="exchange-empty">
                <h3>No exchange requests yet</h3>
                <p>
                  Choose a connected student below to start an exchange.
                </p>
              </div>
            ) : (
              <div className="exchange-list">

                {exchanges.map((item) => {
                  const requesterId = getId(item.requester);
                  const receiverId = getId(item.receiver);

                  const isRequester =
                    requesterId === currentUserId;

                  const otherPerson = isRequester
                    ? item.receiver
                    : item.requester;

                  const otherName =
                    otherPerson?.fullName ||
                    "SkillSwap Member";

                  const isReceiver =
                    receiverId === currentUserId;

                  const otherPersonId =
                    getId(otherPerson);

                  return (
                    <div
                      className="exchange-card"
                      key={item._id}
                    >

                      <div className="exchange-person-header">

                        <div className="exchange-avatar">
                          {otherName.charAt(0).toUpperCase()}
                        </div>

                        <div className="exchange-person-info">
                          <h3>{otherName}</h3>

                          <p>
                            {isRequester
                              ? "You sent this request"
                              : "You received this request"}
                          </p>
                        </div>

                        <span
                          className={`exchange-status ${item.status}`}
                        >
                          {getStatusLabel(item.status)}
                        </span>

                      </div>

                      <div className="exchange-details">
                        {(() => {
                          const teaching = isRequester ? item.teachSkill : item.learnSkill;
                          const learning = isRequester ? item.learnSkill : item.teachSkill;
                          return (
                            <>
                              <p>
                                <strong>Teaching:</strong> {teaching}
                              </p>
                              <p>
                                <strong>Learning:</strong> {learning}
                              </p>
                            </>
                          );
                        })()}
                      </div>

                      {/* PENDING REQUEST */}
                      {item.status === "pending" &&
                        isReceiver && (
                          <div className="exchange-actions">

                            <button
                              className="exchange-accept-button"
                              disabled={busyId === item._id}
                              onClick={() =>
                                respondToExchange(
                                  item._id,
                                  "accepted"
                                )
                              }
                            >
                              Accept
                            </button>

                            <button
                              className="exchange-reject-button"
                              disabled={busyId === item._id}
                              onClick={() =>
                                respondToExchange(
                                  item._id,
                                  "rejected"
                                )
                              }
                            >
                              Reject
                            </button>

                          </div>
                        )}

                      {item.status === "pending" &&
                        isRequester && (
                          <p className="exchange-waiting">
                            Waiting for the other student to respond.
                          </p>
                        )}

                      {/* IN PROGRESS */}
                      {item.status === "in-progress" && (
                        <div className="exchange-progress">

                          <p>
                            Your confirmation:{" "}
                            {isRequester
                              ? item.requesterCompleted
                                ? "Completed"
                                : "Pending"
                              : item.receiverCompleted
                                ? "Completed"
                                : "Pending"}
                          </p>

                          <p>
                            Other student's confirmation:{" "}
                            {isRequester
                              ? item.receiverCompleted
                                ? "Completed"
                                : "Pending"
                              : item.requesterCompleted
                                ? "Completed"
                                : "Pending"}
                          </p>

                          <button
                            className="exchange-complete-button"
                            disabled={
                              busyId === item._id ||
                              (isRequester
                                ? item.requesterCompleted
                                : item.receiverCompleted)
                            }
                            onClick={() =>
                              confirmCompletion(item._id)
                            }
                          >
                            {(isRequester
                              ? item.requesterCompleted
                              : item.receiverCompleted)
                              ? "You Confirmed Completion"
                              : "Confirm Completion"}
                          </button>

                        </div>
                      )}

                      {/* COMPLETED */}
                      {item.status === "completed" && (
                        <>
                          <p className="exchange-completed-text">
                            Both students confirmed. Exchange completed!
                          </p>

                          {renderReviewSection(
                            item,
                            otherName
                          )}
                        </>
                      )}

                      {/* CHAT - ONLY ACCEPTED EXCHANGES */}
                      {item.status === "in-progress" &&
                        renderChatButton(otherPersonId)}

                    </div>
                  );
                })}

              </div>
            )}

          </section>

          {/* CONNECTED STUDENTS */}
          <section className="exchange-workflow-section">

            <div className="exchange-section-heading">
              <div>
                <h2>Your Connected Students</h2>

                <p>
                  Send an exchange request to an accepted connection.
                </p>
              </div>
            </div>

            {connections.length === 0 ? (
              <div className="exchange-empty">

                <h3>No accepted connections yet</h3>

                <p>
                  Connect with students before requesting a skill exchange.
                </p>

                <button
                  onClick={() => navigate("/find-people")}
                >
                  Find People <ArrowRight size={14} aria-hidden="true" />
                </button>

              </div>
            ) : (
              <div className="exchange-list">

                {connections.map((connection) => {
                  const person = connection.person;
                  const personId = getId(person);

                  const teachSkills =
                    getSkills(person.teachSkills);

                  const learnSkills =
                    getSkills(person.learnSkills);

                  const form =
                    skillForms[personId] || {};

                  const mySkillOptions =
                    getMySkillOptions();

                  const partnerSkillOptions =
                    getPartnerSkillOptions(person);

                  const canExchange =
                    mySkillOptions.length > 0 &&
                    partnerSkillOptions.length > 0;

                  return (
                    <div
                      className="exchange-card"
                      key={personId}
                    >

                      {/* PERSON DETAILS */}
                      <div className="exchange-person-header">

                        <div className="exchange-avatar">
                          {(person.fullName || "U")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div className="exchange-person-info">
                          <h3>
                            {person.fullName || "SkillSwap Member"}
                          </h3>

                          <p>
                            {person.department ||
                              "Department not added"}
                          </p>
                        </div>

                        <span className="accepted-badge">
                          Connected
                        </span>

                      </div>

                      {person.bio && (
                        <p className="exchange-bio">
                          {person.bio}
                        </p>
                      )}

                      {/* PARTNER TEACHING SKILLS */}
                      <div className="exchange-skill-group">

                        <h4>
Skills They Can Teach
                        </h4>

                        <div className="exchange-skill-tags teach-tags">

                          {teachSkills.length > 0 ? (
                            teachSkills.map((skill, index) => (
                              <span key={`${skill}-${index}`}>
                                {skill}
                              </span>
                            ))
                          ) : (
                            <p className="no-skills">
                              No teaching skills added.
                            </p>
                          )}

                        </div>

                      </div>

                      {/* PARTNER LEARNING SKILLS */}
                      <div className="exchange-skill-group">

                        <h4>
Skills They Want to Learn
                        </h4>

                        <div className="exchange-skill-tags learn-tags">

                          {learnSkills.length > 0 ? (
                            learnSkills.map((skill, index) => (
                              <span key={`${skill}-${index}`}>
                                {skill}
                              </span>
                            ))
                          ) : (
                            <p className="no-skills">
                              No learning skills added.
                            </p>
                          )}

                        </div>

                      </div>

                      {/* START EXCHANGE */}
                      <div className="exchange-request-form">

                        <h4>Start a Skill Exchange</h4>

                        {!canExchange ? (
                          <div className="exchange-form-note">

                            {!mySkillOptions.length && (
                              <p>
                                You have not registered any skills.
                                Please add skills in My Skills first.
                              </p>
                            )}

                            {!partnerSkillOptions.length && (
                              <p>
                                {person.fullName || "This student"} has
                                not registered any teaching skills yet.
                              </p>
                            )}

                          </div>
                        ) : (
                          <>

                            {/* SKILL I CAN TEACH */}
                            <label htmlFor={`teach-${personId}`}>
                              Skill you can teach them
                            </label>

                            <select
                              id={`teach-${personId}`}
                              value={
                                mySkillOptions.includes(form.teachSkill)
                                  ? form.teachSkill
                                  : ""
                              }
                              onChange={(event) =>
                                updateSkillForm(
                                  personId,
                                  "teachSkill",
                                  event.target.value
                                )
                              }
                            >
                              <option value="">
                                Select one of your registered skills
                              </option>

                              {mySkillOptions.map((skill) => (
                                <option
                                  key={skill}
                                  value={skill}
                                >
                                  {skill}
                                </option>
                              ))}

                            </select>

                            {/* SKILL I WANT TO LEARN */}
                            <label htmlFor={`learn-${personId}`}>
                              Skill you want to learn from them
                            </label>

                            <select
                              id={`learn-${personId}`}
                              value={
                                partnerSkillOptions.includes(form.learnSkill)
                                  ? form.learnSkill
                                  : ""
                              }
                              onChange={(event) =>
                                updateSkillForm(
                                  personId,
                                  "learnSkill",
                                  event.target.value
                                )
                              }
                            >
                              <option value="">
                                Select their registered teaching skill
                              </option>

                              {partnerSkillOptions.map((skill) => (
                                <option
                                  key={skill}
                                  value={skill}
                                >
                                  {skill}
                                </option>
                              ))}

                            </select>

                          </>
                        )}

                        {/* SEND BUTTON */}
                        <button
                          className="exchange-send-button"
                          disabled={
                            !canExchange ||
                            busyId === personId ||
                            !mySkillOptions.includes(form.teachSkill) ||
                            !partnerSkillOptions.includes(form.learnSkill)
                          }
                          onClick={() =>
                            sendExchangeRequest(personId)
                          }
                        >
                          {busyId === personId
                            ? "Sending..."
                            : "Send Exchange Request"}
                        </button>

                      </div>

                      {/* No Chat button here.
                          Chat is available only after exchange acceptance. */}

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

export default Exchanges;


