
import { API_URL } from "../config.js";
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, BookOpen, Users, ArrowRight, X, CheckCircle2, Clock } from "lucide-react";
import "./LearnSkills.css";

const API = API_URL;

function LearnSkills() {
    const navigate = useNavigate();

    const [skills, setSkills] = useState([]);
    const [connectionStatuses, setConnectionStatuses] = useState({});
    const [search, setSearch] = useState("");
    const [selectedSkill, setSelectedSkill] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [sendingId, setSendingId] = useState("");

    const token = localStorage.getItem("skillswapToken");

    // Get logged-in user details
    const currentUser = JSON.parse(
        localStorage.getItem("skillswapUser") || "{}"
    );

    const currentUserId =
        currentUser._id || currentUser.id || currentUser.userId;

    const fetchSkills = async () => {
        try {
            setLoading(true);
            setError("");

            const headers = {
                Authorization: `Bearer ${token}`
            };

            const [response, usersResponse] = await Promise.all([
                fetch(`${API}/skills`, { headers }),
                fetch(`${API}/users`, { headers })
            ]);

            const data = await response.json();

            if (response.status === 401 || usersResponse.status === 401) {
                localStorage.removeItem("skillswapToken");
                localStorage.removeItem("skillswapUser");
                navigate("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(data.message || "Unable to load skills.");
            }

            // Connection status comes from MongoDB through /api/users.
            // If that request fails, the skill list still renders and the
            // backend still prevents duplicate connection requests.
            const statusMap = {};

            if (usersResponse.ok) {
                const usersData = await usersResponse.json();

                (usersData.users || []).forEach((person) => {
                    const personId = person._id || person.id;

                    if (personId) {
                        statusMap[String(personId)] =
                            person.connectionStatus || "none";
                    }
                });
            }

            setConnectionStatuses(statusMap);
            setSkills(Array.isArray(data) ? data : data.skills || []);

        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSkills();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Group skills and hide the logged-in user's own skills
    const groupedSkills = useMemo(() => {
        const groups = {};

        skills.forEach((skill) => {
            const name = skill.name?.trim();

            if (!name || !skill.user) return;

            const teacher = skill.user;
            const teacherId = teacher._id || teacher.id;

            if (!teacherId) return;

            // Do not show my own skills or name
            if (
                currentUserId &&
                String(currentUserId) === String(teacherId)
            ) {
                return;
            }

            const key = name.toLowerCase();

            if (!groups[key]) {
                groups[key] = {
                    name,
                    teachers: []
                };
            }

            const alreadyAdded = groups[key].teachers.some(
                (item) => String(item.id) === String(teacherId)
            );

            if (!alreadyAdded) {
                groups[key].teachers.push({
                    id: teacherId,
                    name: teacher.fullName || teacher.name || "Student",
                    email: teacher.email || "",
                    department: teacher.department || "Student",
                    description: skill.description || "",
                    connectionStatus:
                        connectionStatuses[String(teacherId)] || "none"
                });
            }
        });

        return Object.values(groups).sort((a, b) =>
            a.name.localeCompare(b.name)
        );
    }, [skills, currentUserId, connectionStatuses]);

    // Search skills and teacher names
    const filteredSkills = groupedSkills.filter((group) => {
        const query = search.toLowerCase();

        return (
            group.name.toLowerCase().includes(query) ||
            group.teachers.some((teacher) =>
                teacher.name.toLowerCase().includes(query)
            )
        );
    });

    // Send connection request
    const sendConnectionRequest = async (teacherId) => {
        try {
            setSendingId(teacherId);
            setMessage("");
            setError("");

            const response = await fetch(`${API}/connections/send`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    receiverId: teacherId
                })
            });

            const data = await response.json();

            if (response.status === 401) {
                localStorage.removeItem("skillswapToken");
                localStorage.removeItem("skillswapUser");
                navigate("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.message || "Request could not be sent."
                );
            }

            setMessage(
                data.message || "Connection request sent successfully!"
            );

            // Reflect the saved MongoDB relation immediately so the
            // button cannot send the same request twice.
            setConnectionStatuses((previous) => ({
                ...previous,
                [String(teacherId)]: "sent"
            }));

        } catch (err) {
            setError(err.message);
        } finally {
            setSendingId("");
        }
    };

    return (
        <div className="learn-page">

            <div className="learn-header">
                <span className="learn-tag">
                    SKILLSWAP COMMUNITY
                </span>

                <h1>Discover Amazing Skills <Sparkles size={28} className="inline-icon" aria-hidden="true" /></h1>

                <p>
                    Explore skills shared by other students and connect
                    with people who can help you learn something new.
                </p>
            </div>

            <div className="learn-actions">
                <input
                    type="text"
                    className="skill-search"
                    placeholder="Search skills or teacher names..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            {message && (
                <div className="learn-message success-message">
                    {message}
                </div>
            )}

            {error && (
                <div className="learn-message error-message">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="no-skills">
                    Loading skills...
                </div>
            ) : filteredSkills.length === 0 ? (
                <div className="no-skills">
                    <h2>No skills found</h2>
                    <p>
                        Other students' skills will appear here.
                    </p>
                </div>
            ) : (
                <div className="skills-container">

                    {filteredSkills.map((group) => (
                        <div
                            className="skill-card"
                            key={group.name.toLowerCase()}
                        >

                            <div className="card-top">
                                <div className="skill-icon"><BookOpen size={22} aria-hidden="true" /></div>

                                <span className="skill-category">
                                    COMMUNITY SKILL
                                </span>
                            </div>

                            <h2>{group.name}</h2>

                            <p className="skill-description">
                                Learn {group.name} from other students
                                in your community.
                            </p>

                            <div className="teacher-count">
                                <Users size={16} aria-hidden="true" />

                                <strong>
                                    {group.teachers.length}
                                </strong>

                                <span>
                                    {group.teachers.length === 1
                                        ? "Teacher available"
                                        : "Teachers available"}
                                </span>
                            </div>

                            <button
                                className="view-btn"
                                onClick={() => setSelectedSkill(group)}
                            >
                                Explore Teachers <ArrowRight size={14} aria-hidden="true" />
                            </button>

                        </div>
                    ))}

                </div>
            )}

            {/* Teacher Details Popup */}
            {selectedSkill && (
                <div
                    className="skill-modal-overlay"
                    onClick={() => setSelectedSkill(null)}
                >
                    <div
                        className="skill-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <button
                            className="modal-close"
                            onClick={() => setSelectedSkill(null)}
                        >
                            <X size={18} aria-hidden="true" />
                        </button>

                        <span className="learn-tag">
                            AVAILABLE TEACHERS
                        </span>

                        <h2>{selectedSkill.name}</h2>

                        <p className="modal-subtitle">
                            Students who can teach this skill
                        </p>

                        <div className="teacher-list">

                            {selectedSkill.teachers.map((teacher) => (
                                <div
                                    className="teacher-card"
                                    key={teacher.id}
                                >

                                    <div className="teacher-avatar">
                                        {teacher.name
                                            .charAt(0)
                                            .toUpperCase()}
                                    </div>

                                    <div className="teacher-info">
                                        <h3>{teacher.name}</h3>

                                        <p>{teacher.department}</p>

                                        {teacher.description && (
                                            <small>
                                                {teacher.description}
                                            </small>
                                        )}
                                    </div>

                                    {teacher.connectionStatus ===
                                    "accepted" ? (
                                        <span className="connected-label">
<CheckCircle2 size={14} aria-hidden="true" /> Already Connected
                                        </span>
                                    ) : teacher.connectionStatus ===
                                      "sent" ? (
                                        <span className="pending-label">
                                            Request Pending
                                        </span>
                                    ) : teacher.connectionStatus ===
                                      "received" ? (
                                        <button
                                            className="connect-btn request-btn"
                                            onClick={() =>
                                                navigate(
                                                    "/received-requests"
                                                )
                                            }
                                        >
                                            View Request
                                        </button>
                                    ) : (
                                        <button
                                            className="connect-btn"
                                            disabled={
                                                sendingId === teacher.id
                                            }
                                            onClick={() =>
                                                sendConnectionRequest(
                                                    teacher.id
                                                )
                                            }
                                        >
                                            {sendingId === teacher.id
                                                ? "Sending..."
                                                : "Connect"}
                                        </button>
                                    )}

                                </div>
                            ))}

                        </div>

                    </div>
                </div>
            )}

        </div>
    );
}

export default LearnSkills;


