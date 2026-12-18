
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { io } from "socket.io-client";
import { API_URL, SOCKET_URL, SERVER_URL } from "../config.js";
import { ArrowLeft, BookOpen, Handshake, CalendarDays, X, Paperclip, Download, FileText, Check, CheckCheck, MessageCircle } from "lucide-react";
import "./Chat.css";

function Chat() {
    const { userId } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const planId = searchParams.get("plan") || "";

    const [messages, setMessages] = useState([]);
    const [sessions, setSessions] = useState([]);
    const [plan, setPlan] = useState(null);
    const [planError, setPlanError] = useState("");

    const [newMessage, setNewMessage] = useState("");
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState("");

    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [sessionSubmitting, setSessionSubmitting] = useState(false);
    const [respondingSession, setRespondingSession] = useState("");

    const [error, setError] = useState("");
    const [sessionError, setSessionError] = useState("");

    const [isOnline, setIsOnline] = useState(false);
    const [partnerTyping, setPartnerTyping] = useState(false);
    const [partner, setPartner] = useState(null);

    const [activeLearningOption, setActiveLearningOption] = useState("");
    const [sessionDate, setSessionDate] = useState("");
    const [sessionTime, setSessionTime] = useState("");
    const [sessionDuration, setSessionDuration] = useState("60");
    const [sessionNote, setSessionNote] = useState("");

    const bottomRef = useRef(null);
    const socketRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const fileInputRef = useRef(null);

    const token = localStorage.getItem("skillswapToken");

    const currentUser = JSON.parse(
        localStorage.getItem("skillswapUser") || "{}"
    );

    const currentUserId = String(
        currentUser._id || currentUser.id || ""
    );

    // HIDE ONLY ACCEPTED CONNECTION ERRORS
    const isConnectionError = (message) => {
        const text = String(message || "").toLowerCase();

        return (
            text.includes("accepted connection required") ||
            text.includes("chat is available only for accepted connections")
        );
    };

    // GET USER ID
    const getId = (user) => {
        if (!user) return "";

        if (typeof user === "string") {
            return String(user);
        }

        return String(user._id || user.id || "");
    };

    // CHECK MY MESSAGE
    const isMyMessage = (message) => {
        return getId(message.sender) === currentUserId;
    };

    // GET PARTNER NAME
    const getPartnerName = () => {
        const message = messages.find((msg) => {
            return getId(msg.sender) === String(userId) ||
                getId(msg.receiver) === String(userId);
        });

        if (message) {
            if (getId(message.sender) === String(userId)) {
                return message.sender?.name ||
                    message.sender?.fullName || "Student";
            }

            return message.receiver?.name ||
                message.receiver?.fullName || "Student";
        }

        const session = sessions[0];

        if (session) {
            if (getId(session.requester) === String(userId)) {
                return session.requester?.fullName || "Student";
            }

            if (getId(session.receiver) === String(userId)) {
                return session.receiver?.fullName || "Student";
            }
        }

        return partner?.fullName || partner?.name || "Student";
    };

    // FORMAT TIME
    const formatTime = (date) => {
        if (!date) return "";

        return new Date(date).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    // FORMAT FILE SIZE
    const formatFileSize = (size) => {
        if (!size) return "";

        if (size < 1024) return size + " B";

        if (size < 1024 * 1024) {
            return (size / 1024).toFixed(1) + " KB";
        }

        return (size / (1024 * 1024)).toFixed(1) + " MB";
    };

    // GET FILE URL
    const getFileUrl = (fileUrl) => {
        if (!fileUrl) return "";

        if (fileUrl.startsWith("http")) {
            return fileUrl;
        }

        return `${SERVER_URL}${fileUrl}`;
    };

    // FETCH PARTNER DETAILS
    const fetchPartner = async () => {
        try {
            const response = await fetch(`${API_URL}/users`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load user");
            }

            const person = (data.users || []).find(
                (user) => getId(user) === String(userId)
            );

            setPartner(person || null);
        } catch (err) {
            console.error("Fetch partner error:", err);
        }
    };

    // FETCH PLAN CONTEXT (WHEN CHAT IS OPENED FROM A LEARNING PLAN)
    const fetchPlan = async () => {
        if (!planId) {
            setPlan(null);
            setPlanError("");
            return;
        }

        try {
            const response = await fetch(
                `${API_URL}/learning-plans/${planId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to load learning plan"
                );
            }

            const loadedPlan = data.plan;
            const exchange = loadedPlan?.exchange;

            const participantIds = [
                getId(exchange?.requester),
                getId(exchange?.receiver)
            ];

            // The URL partner must be the other participant of the plan.
            const validPartner =
                participantIds.includes(String(userId)) &&
                participantIds.includes(currentUserId);

            if (!validPartner) {
                setPlan(null);
                setPlanError(
                    "This plan chat does not belong to this conversation."
                );
                return;
            }

            setPlan(loadedPlan);
            setPlanError("");

        } catch (err) {
            console.error("Fetch plan error:", err);
            setPlan(null);
            setPlanError(err.message || "Unable to load learning plan");
        }
    };

    // FETCH MESSAGES
    const fetchMessages = async () => {
        try {
            const planQuery = planId
                ? `?planId=${encodeURIComponent(planId)}`
                : "";

            const response = await fetch(
                `${API_URL}/messages/${userId}${planQuery}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load messages");
            }

            setMessages(data.messages || data.chats || []);
            setError("");

        } catch (err) {
            console.error("Fetch messages error:", err);

            if (isConnectionError(err.message)) {
                setError("");
                setMessages([]);
            } else {
                setError(err.message || "Unable to load messages");
            }
        } finally {
            setLoading(false);
        }
    };

    // FETCH LEARNING SESSIONS
    const fetchSessions = async () => {
        try {
            const response = await fetch(
                `${API_URL}/learning-sessions/with/${userId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load sessions");
            }

            setSessions(data.sessions || []);

        } catch (err) {
            console.error("Fetch sessions error:", err);
            setSessionError(err.message || "Unable to load session requests");
        }
    };

    // STOP TYPING
    const stopTyping = () => {
        if (socketRef.current) {
            socketRef.current.emit("stopTyping", {
                receiverId: String(userId)
            });
        }

        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = null;
        }
    };

    // HANDLE TYPING
    const handleTyping = (value) => {
        setNewMessage(value);

        if (!socketRef.current || !value.trim()) {
            stopTyping();
            return;
        }

        socketRef.current.emit("typing", {
            receiverId: String(userId)
        });

        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }

        typingTimeoutRef.current = setTimeout(() => {
            stopTyping();
        }, 1200);
    };

    // SELECT FILE
    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif",
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ];

        if (!allowedTypes.includes(file.type)) {
            setError("Only JPG, PNG, WEBP, GIF, PDF, DOC and DOCX files are allowed.");
            e.target.value = "";
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            setError("File size must be below 10 MB.");
            e.target.value = "";
            return;
        }

        setError("");
        setSelectedFile(file);

        if (file.type.startsWith("image/")) {
            setPreviewUrl(URL.createObjectURL(file));
        } else {
            setPreviewUrl("");
        }
    };

    // REMOVE SELECTED FILE
    const removeSelectedFile = () => {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }

        setSelectedFile(null);
        setPreviewUrl("");

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    // SOCKET CONNECTION
    useEffect(() => {
        if (!currentUserId || !userId) return;

        const socket = io(SOCKET_URL, {
            transports: ["websocket", "polling"],
            auth: {
                token
            }
        });

        socketRef.current = socket;

        socket.on("connect", () => {
            socket.emit("joinRoom", currentUserId);
        });

        socket.on("onlineUsers", (users) => {
            if (Array.isArray(users)) {
                setIsOnline(
                    users.map(String).includes(String(userId))
                );
            }
        });

        socket.on("userStatus", (data) => {
            if (String(data.userId) === String(userId)) {
                setIsOnline(data.status === "online");
            }
        });

        socket.on("receiveMessage", (receivedMessage) => {
            const senderId = getId(receivedMessage.sender);
            const messagePlanId = getId(receivedMessage.plan);

            if (senderId !== String(userId)) return;

            // Keep plan chats and the general chat separate in real time.
            if (planId && messagePlanId !== String(planId)) return;
            if (!planId && receivedMessage.plan) return;

            fetchMessages();
        });

        socket.on("newLearningSession", () => {
            fetchSessions();
        });

        socket.on("learningSessionUpdated", () => {
            fetchSessions();
        });

        socket.on("userTyping", (data) => {
            if (String(data.userId) === String(userId)) {
                setPartnerTyping(true);
            }
        });

        socket.on("userStoppedTyping", (data) => {
            if (String(data.userId) === String(userId)) {
                setPartnerTyping(false);
            }
        });

        socket.on("messagesRead", (data) => {
            if (String(data.readerId) === String(userId)) {
                setMessages((previousMessages) =>
                    previousMessages.map((message) => {
                        if (getId(message.sender) === currentUserId) {
                            return {
                                ...message,
                                isRead: true
                            };
                        }

                        return message;
                    })
                );
            }
        });

        return () => {
            stopTyping();

            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }

            socket.disconnect();
            socketRef.current = null;
        };

    }, [userId, currentUserId, planId]);

    // LOAD MESSAGES AND SESSIONS
    useEffect(() => {
        setLoading(true);
        setError("");
        setSessionError("");

        fetchMessages();
        fetchSessions();
        fetchPartner();
        fetchPlan();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId, planId]);

    // AUTO SCROLL
    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: "smooth"
        });
    }, [messages, sessions, partnerTyping]);

    // SEND TEXT / IMAGE / FILE
    const handleSendMessage = async (e) => {
        e.preventDefault();

        if ((!newMessage.trim() && !selectedFile) || sending) {
            return;
        }

        if (planId && planError) {
            setError(planError);
            return;
        }

        try {
            setSending(true);
            setError("");

            stopTyping();

            const formData = new FormData();

            formData.append("message", newMessage.trim());

            if (planId) {
                formData.append("planId", planId);
            }

            if (selectedFile) {
                formData.append("file", selectedFile);
            }

            const response = await fetch(
                `${API_URL}/messages/${userId}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Message not sent");
            }

            const sentMessage = data.chat || data.message;

            if (sentMessage && typeof sentMessage === "object") {
                setMessages((previousMessages) => {
                    const exists = previousMessages.some(
                        (msg) => String(msg._id) === String(sentMessage._id)
                    );

                    if (exists) return previousMessages;

                    return [...previousMessages, sentMessage];
                });
            } else {
                await fetchMessages();
            }

            setNewMessage("");
            removeSelectedFile();

        } catch (err) {
            console.error("Send message error:", err);

            if (isConnectionError(err.message)) {
                setError("");
            } else {
                setError(err.message || "Message sending failed");
            }
        } finally {
            setSending(false);
        }
    };

    // OPEN MATERIAL UPLOAD
    const openMaterialUpload = () => {
        setError("");
        fileInputRef.current?.click();
    };

    // CLOSE LEARNING FORM
    const closeLearningForm = () => {
        setActiveLearningOption("");
        setSessionDate("");
        setSessionTime("");
        setSessionDuration("60");
        setSessionNote("");
        setSessionError("");
    };

    // CREATE SESSION REQUEST
    const handleSessionSubmit = async (e) => {
        e.preventDefault();

        if (!sessionDate || !sessionTime) {
            setSessionError("Please select date and time.");
            return;
        }

        const selectedDateTime = new Date(
            `${sessionDate}T${sessionTime}`
        );

        if (selectedDateTime <= new Date()) {
            setSessionError("Please select a future date and time.");
            return;
        }

        if (
            activeLearningOption === "meet" &&
            !sessionNote.trim()
        ) {
            setSessionError("Please enter a supervised public campus meeting place.");
            return;
        }

        try {
            setSessionSubmitting(true);
            setSessionError("");

            const requestBody = {
                sessionType:
                    activeLearningOption === "meet"
                        ? "in_person"
                        : "online",
                sessionDate,
                sessionTime,
                duration: Number(sessionDuration),
                sessionNote: sessionNote.trim()
            };

            const response = await fetch(
                `${API_URL}/learning-sessions/with/${userId}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(requestBody)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Session request failed");
            }

            if (data.session) {
                setSessions((previous) => {
                    const exists = previous.some(
                        (item) => item._id === data.session._id
                    );

                    return exists
                        ? previous
                        : [data.session, ...previous];
                });
            }

            await fetchSessions();

            closeLearningForm();

            alert("Session request sent successfully!");

        } catch (err) {
            console.error("Session request error:", err);
            setSessionError(err.message || "Unable to send session request");
        } finally {
            setSessionSubmitting(false);
        }
    };

    // ACCEPT OR REJECT SESSION
    const handleSessionResponse = async (sessionId, status) => {
        try {
            setRespondingSession(sessionId);
            setSessionError("");

            const response = await fetch(
                `${API_URL}/learning-sessions/${sessionId}/respond`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ status })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to update session");
            }

            await fetchSessions();

        } catch (err) {
            console.error("Session response error:", err);
            setSessionError(err.message || "Unable to update session");
        } finally {
            setRespondingSession("");
        }
    };

    const partnerName = getPartnerName();

    // SESSION STATUS TEXT
    const getSessionStatus = (session) => {
        if (session.status === "accepted") return "Confirmed";
        if (session.status === "rejected") return "Declined";

        if (getId(session.requester) === currentUserId) {
            return "Waiting for response";
        }

        return "New request";
    };

    return (
        <div className="chat-page">

            <div className="chat-container">

                {/* HEADER */}
                <div className="chat-topbar">

                    <button className="back-btn" onClick={() => navigate(-1)} aria-label="Back">
                        <ArrowLeft size={20} aria-hidden="true" />
                    </button>

                    <div className="partner-avatar">
                        {partnerName.charAt(0).toUpperCase()}
                    </div>

                    <div className="partner-info">
                        <h2>{partnerName}</h2>

                        <div className="partner-status">
                            <span className={`status-dot ${isOnline ? "online" : "offline"}`}></span>

                            <span>
                                {partnerTyping
                                    ? "Typing..."
                                    : isOnline
                                        ? "Online"
                                        : "Offline"}
                            </span>
                        </div>
                    </div>

                    <div className="chat-brand">
                        SkillSwap
                    </div>

                </div>

                {/* PLAN CONTEXT */}
                {planId && (
                    <div
                        className={
                            planError
                                ? "chat-plan-banner error"
                                : "chat-plan-banner"
                        }
                    >
                        <div>
                            <span className="chat-plan-label">
                                LEARNING PLAN CHAT
                            </span>

                            <h3>
                                {plan?.title ||
                                    (planError
                                        ? "Plan unavailable"
                                        : "Loading plan...")}
                            </h3>

                            {plan && (
                                <p>
                                    {(() => {
                                        const requesterId = String(plan.exchange?.requester?._id || plan.exchange?.requester || "");
                                        const isRequester = requesterId === currentUserId;
                                        const teaching = isRequester ? plan.exchange?.teachSkill : plan.exchange?.learnSkill;
                                        const learning = isRequester ? plan.exchange?.learnSkill : plan.exchange?.teachSkill;
                                        return `${teaching || ""} ↔ ${learning || ""}`;
                                    })()}
                                    {plan.sessionDate
                                        ? ` · Session ${plan.sessionDate}${
                                              plan.sessionTime
                                                  ? ` at ${plan.sessionTime}`
                                                  : ""
                                          }`
                                        : ""}
                                </p>
                            )}

                            {planError && <p>{planError}</p>}
                        </div>

                        <button
                            type="button"
                            className="chat-plan-button"
                            onClick={() => navigate("/learning-plans")}
                        >
                            Back to Plans
                        </button>
                    </div>
                )}

                {/* THREE LEARNING OPTIONS */}
                <div className="learning-options">

                    <h3 className="learning-options-title">
                        Choose Your Learning Method
                    </h3>

                    <div className="learning-options-grid">

                        <button
                            type="button"
                            className="learning-option-card"
                            onClick={openMaterialUpload}
                        >
                            <div className="learning-option-icon"></div>

                            <div className="learning-option-details">
                                <h4>Share Materials</h4>
                                <p>Share notes, PDFs and files</p>
                            </div>
                        </button>

                        <button
                            type="button"
                            className="learning-option-card"
                            onClick={() => {
                                setError("");
                                setSessionError("");
                                setActiveLearningOption("meet");
                            }}
                        >
                            <div className="learning-option-icon"></div>

                            <div className="learning-option-details">
                                <h4>Meet & Learn</h4>
                                <p>Learn together in person</p>
                            </div>
                        </button>

                        <button
                            type="button"
                            className="learning-option-card"
                            onClick={() => {
                                setError("");
                                setSessionError("");
                                setActiveLearningOption("online");
                            }}
                        >
                            <div className="learning-option-icon"></div>

                            <div className="learning-option-details">
                                <h4>Online Schedule</h4>
                                <p>Plan an online session</p>
                            </div>
                        </button>

                    </div>
                </div>

                {/* SESSION FORM */}
                {activeLearningOption && (
                    <div className="learning-modal-overlay">

                        <div className="learning-modal">

                            <button
                                type="button"
                                className="learning-modal-close"
                                onClick={closeLearningForm}
                            >
                                <X size={16} aria-hidden="true" />
                            </button>

                            <div className="learning-modal-icon">
                                {activeLearningOption === "meet" ? <Handshake size={18} aria-hidden="true" /> : <CalendarDays size={18} aria-hidden="true" />}
                            </div>

                            <h2>
                                {activeLearningOption === "meet"
                                    ? "Meet & Learn"
                                    : "Online Learning Schedule"}
                            </h2>

                            <p className="learning-modal-description">
                                Plan a learning session with {partnerName}.
                            </p>

                            <form
                                className="learning-session-form"
                                onSubmit={handleSessionSubmit}
                            >

                                <label>Session Date</label>

                                <input
                                    type="date"
                                    value={sessionDate}
                                    min={new Date().toLocaleDateString("en-CA")}
                                    onChange={(e) => setSessionDate(e.target.value)}
                                    required
                                />

                                <label>Session Time</label>

                                <input
                                    type="time"
                                    value={sessionTime}
                                    onChange={(e) => setSessionTime(e.target.value)}
                                    required
                                />

                                <label>Duration</label>

                                <select
                                    value={sessionDuration}
                                    onChange={(e) => setSessionDuration(e.target.value)}
                                >
                                    <option value="30">30 minutes</option>
                                    <option value="60">1 hour</option>
                                    <option value="90">1 hour 30 minutes</option>
                                    <option value="120">2 hours</option>
                                </select>

                                {activeLearningOption === "meet" && (
                                    <>
                                        <label>Public Meeting Place</label>

                                        <input
                                            type="text"
                                            placeholder="Supervised public campus place"
                                            value={sessionNote}
                                            onChange={(e) => setSessionNote(e.target.value)}
                                            required
                                        />
                                    </>
                                )}

                                {activeLearningOption === "online" && (
                                    <>
                                        <label>Meeting Platform / Note</label>

                                        <input
                                            type="text"
                                            placeholder="Google Meet / Zoom (optional)"
                                            value={sessionNote}
                                            onChange={(e) => setSessionNote(e.target.value)}
                                        />
                                    </>
                                )}

                                {sessionError && (
                                    <div className="chat-error">
                                        {sessionError}
                                    </div>
                                )}

                                <div className="learning-modal-actions">

                                    <button
                                        type="button"
                                        className="learning-cancel-btn"
                                        onClick={closeLearningForm}
                                        disabled={sessionSubmitting}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="learning-submit-btn"
                                        disabled={sessionSubmitting}
                                    >
                                        {sessionSubmitting
                                            ? "Sending..."
                                            : "Send Request"}
                                    </button>

                                </div>

                            </form>

                            <p className="learning-form-note">
                                In-person sessions should take place in a supervised public campus area.
                            </p>

                        </div>
                    </div>
                )}

                {/* SESSION REQUESTS */}
                <div className="chat-messages">

                    {sessions.length > 0 && (
                        <div className="session-requests-list">

                            <h3><CalendarDays size={18} aria-hidden="true" /> Learning Session Requests</h3>

                            {sessions.map((session) => {

                                const isRequester =
                                    getId(session.requester) === currentUserId;

                                const isReceiver =
                                    getId(session.receiver) === currentUserId;

                                return (
                                    <div
                                        className="session-request-card"
                                        key={session._id}
                                    >

                                        <div className="session-request-header">
                                            <strong>
                                                {session.sessionType === "in_person"
                                                    ? "Meet & Learn" : "Online Session"}
                                            </strong>

                                            <span className={`session-status ${session.status}`}>
                                                {getSessionStatus(session)}
                                            </span>
                                        </div>

                                        <p>
                                            <strong>From:</strong>{" "}
                                            {session.requester?.fullName || "Student"}
                                        </p>

                                        <p>
                                            <strong>To:</strong>{" "}
                                            {session.receiver?.fullName || "Student"}
                                        </p>

                                        <p>
                                            <strong>Date:</strong>{" "}
                                            {session.sessionDate}
                                        </p>

                                        <p>
                                            <strong>Time:</strong>{" "}
                                            {session.sessionTime}
                                        </p>

                                        <p>
                                            <strong>Duration:</strong>{" "}
                                            {session.duration} minutes
                                        </p>

                                        {session.sessionNote && (
                                            <p>
                                                <strong>
                                                    {session.sessionType === "in_person"
                                                        ? "Public Meeting Place:"
                                                        : "Meeting Note:"}
                                                </strong>{" "}
                                                {session.sessionNote}
                                            </p>
                                        )}

                                        {isReceiver && session.status === "pending" && (
                                            <div className="session-response-buttons">

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleSessionResponse(
                                                            session._id,
                                                            "accepted"
                                                        )
                                                    }
                                                    disabled={respondingSession === session._id}
                                                >
                                                    {respondingSession === session._id
                                                        ? "Please wait..."
                                                        : "Accept"}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleSessionResponse(
                                                            session._id,
                                                            "rejected"
                                                        )
                                                    }
                                                    disabled={respondingSession === session._id}
                                                >
                                                    <X size={16} aria-hidden="true" /> Reject
                                                </button>

                                            </div>
                                        )}

                                        {isRequester && session.status === "pending" && (
                                            <p className="session-waiting-text">
                                                Waiting for the other student to respond.
                                            </p>
                                        )}

                                    </div>
                                );
                            })}

                        </div>
                    )}

                    {/* SESSION ERROR */}
                    {sessionError &&
                        !isConnectionError(sessionError) &&
                        !activeLearningOption && (
                            <div className="chat-error">
                                {sessionError}
                            </div>
                        )}

                    {/* MESSAGES */}
                    {loading ? (

                        <div className="chat-empty">
                            <p>Loading messages...</p>
                        </div>

                    ) : messages.length === 0 ? (

                        <div className="chat-empty">
                            <div className="empty-icon"><MessageCircle size={40} aria-hidden="true" /></div>

                            <h3>Start Your Conversation!</h3>

                            <p>
                                Send your first message and start learning together.
                            </p>
                        </div>

                    ) : (

                        messages.map((message, index) => {

                            const isMine = isMyMessage(message);
                            const fileUrl = getFileUrl(message.fileUrl);

                            return (
                                <div
                                    className={`message-row ${isMine ? "my-message" : "other-message"}`}
                                    key={message._id || index}
                                >

                                    {!isMine && (
                                        <div className="small-avatar">
                                            {partnerName.charAt(0).toUpperCase()}
                                        </div>
                                    )}

                                    <div className="message-content">

                                        {!isMine && (
                                            <span className="message-sender">
                                                {partnerName}
                                            </span>
                                        )}

                                        <div className="message-bubble">

                                            {message.message && (
                                                <p>{message.message}</p>
                                            )}

                                            {message.messageType === "image" && fileUrl && (
                                                <a
                                                    href={fileUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="chat-image-link"
                                                >
                                                    <img
                                                        src={fileUrl}
                                                        alt={message.fileName || "Shared image"}
                                                        className="chat-shared-image"
                                                    />
                                                </a>
                                            )}

                                            {message.messageType === "file" && fileUrl && (
                                                <a
                                                    href={fileUrl}
                                                    download={message.fileName || true}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="chat-file-card"
                                                >
                                                    <span className="chat-file-icon"><FileText size={18} aria-hidden="true" /></span>

                                                    <span className="chat-file-details">
                                                        <strong>
                                                            {message.fileName || "Shared file"}
                                                        </strong>

                                                        <small>
                                                            {formatFileSize(message.fileSize)}
                                                        </small>
                                                    </span>

                                                    <span className="chat-download-icon"><Download size={16} aria-hidden="true" /></span>
                                                </a>
                                            )}

                                            <span className="message-time">

                                                {formatTime(message.createdAt)}

                                                {isMine && (
                                                    <span
                                                        className={`message-tick ${message.isRead ? "seen" : ""}`}
                                                    >
                                                        {message.isRead ? <CheckCheck size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
                                                    </span>
                                                )}

                                            </span>

                                        </div>

                                    </div>

                                    {isMine && (
                                        <div className="small-avatar">
                                            {(
                                                currentUser.name ||
                                                currentUser.fullName ||
                                                "Y"
                                            ).charAt(0).toUpperCase()}
                                        </div>
                                    )}

                                </div>
                            );
                        })
                    )}

                    {partnerTyping && (
                        <div className="typing-indicator">

                            <div className="typing-bubble">
                                <span></span>
                                <span></span>
                                <span></span>
                            </div>

                            <span className="typing-text">
                                {partnerName} is typing...
                            </span>

                        </div>
                    )}

                    <div ref={bottomRef}></div>

                </div>

                {/* ERROR */}
                {error && !isConnectionError(error) && (
                    <div className="chat-error">
                        {error}
                    </div>
                )}

                {/* FILE PREVIEW */}
                {selectedFile && (
                    <div className="chat-attachment-preview">

                        {previewUrl ? (
                            <img
                                src={previewUrl}
                                alt="Selected preview"
                                className="attachment-preview-image"
                            />
                        ) : (
                            <div className="attachment-preview-file"><FileText size={22} aria-hidden="true" /></div>
                        )}

                        <div className="attachment-preview-details">
                            <strong>{selectedFile.name}</strong>
                            <small>{formatFileSize(selectedFile.size)}</small>
                        </div>

                        <button
                            type="button"
                            className="remove-attachment-btn"
                            onClick={removeSelectedFile}
                        >
                            <X size={16} aria-hidden="true" />
                        </button>

                    </div>
                )}

                {/* MESSAGE INPUT */}
                <form
                    className="chat-input-area"
                    onSubmit={handleSendMessage}
                >

                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileSelect}
                        accept="image/jpeg,image/png,image/webp,image/gif,.pdf,.doc,.docx"
                        hidden
                    />

                    <button
                        type="button"
                        className="chat-attach-btn"
                        onClick={openMaterialUpload}
                        title="Attach image or document"
                        disabled={sending}
                    >
                        <Paperclip size={20} aria-hidden="true" />
                    </button>

                    <input
                        type="text"
                        placeholder="Type your message..."
                        value={newMessage}
                        onChange={(e) => handleTyping(e.target.value)}
                        autoComplete="off"
                    />

                    <button
                        type="submit"
                        disabled={(!newMessage.trim() && !selectedFile) || sending}
                    >
                        {sending ? "Sending..." : "Send"}
                    </button>

                </form>

                <p className="chat-footer">
                    Connect · Share · Learn with SkillSwap
                </p>

            </div>

        </div>
    );
}

export default Chat;


