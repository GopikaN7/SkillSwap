
import { API_URL } from "../config.js";
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ArrowLeft } from "lucide-react";
import "./FindPeople.css";

function FindPeople() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const token = localStorage.getItem("skillswapToken");

  // FETCH USERS
  const fetchPeople = async () => {
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/users`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem("skillswapToken");
          localStorage.removeItem("skillswapUser");
          navigate("/login", { replace: true });
          return;
        }

        throw new Error(data.message || "Unable to fetch users.");
      }

      setPeople(Array.isArray(data.users) ? data.users : []);

    } catch (err) {
      setError(err.message || "Unable to load people.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPeople();
  }, [token]);

  // CONVERT SKILLS INTO ARRAY
  const getSkillList = (value) => {
    if (!value) return [];

    if (Array.isArray(value)) {
      return value.map((skill) => String(skill).trim()).filter(Boolean);
    }

    return String(value)
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);
  };

  // SEARCH USERS
  const filteredPeople = people.filter((person) => {
    const skills = getSkillList(person.teachSkills);
    const learning = getSkillList(person.learnSkills);

    const searchText = [
      person.fullName,
      person.email,
      person.department,
      person.bio,
      ...skills,
      ...learning
    ].join(" ").toLowerCase();

    return searchText.includes(search.toLowerCase().trim());
  });

  // SEND CONNECTION REQUEST
  const handleConnect = async (personId) => {
    const person = people.find(
      (item) => item._id === personId
    );

    if (!person || person.connectionStatus !== "none" || busyId) {
      return;
    }

    try {
      setBusyId(personId);
      setRequestMessage("");

      const response = await fetch(
        `${API_URL}/connections/send`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            receiverId: personId
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409) {
          await fetchPeople();
        }

        throw new Error(data.message || "Request could not be sent.");
      }

      setPeople((previous) =>
        previous.map((item) =>
          item._id === personId
            ? { ...item, connectionStatus: "sent" }
            : item
        )
      );

      setRequestMessage("Connection request sent successfully!");

    } catch (err) {
      setRequestMessage(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const colors = ["purple", "pink", "orange", "green", "blue"];

  return (
    <div className="people-page">

      {/* HEADER */}
      <header className="people-header">
        <h2>SkillSwap.</h2>

        <button onClick={() => navigate("/dashboard")}>
<ArrowLeft size={16} aria-hidden="true" /> Dashboard
        </button>
      </header>

      {/* BANNER */}
      <section className="people-banner">
        <span>SKILLSWAP COMMUNITY</span>

        <h1>Find Your Learning Partners</h1>

        <p>
          Discover registered students, share knowledge and grow together.
        </p>
      </section>

      {/* SEARCH */}
      <div className="people-search">
        <Search size={18} className="people-search-icon" aria-hidden="true" />

        <input
          type="text"
          placeholder="Search by name, department or skills..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* TITLE */}
      <div className="people-title">
        <div>
          <h2>Discover People</h2>
          <p>Connect with registered SkillSwap members.</p>
        </div>

        <span>{filteredPeople.length} Members</span>
      </div>

      {/* MESSAGE */}
      {requestMessage && (
        <p className="people-message" role="status">
          {requestMessage}
        </p>
      )}

      {/* PEOPLE CARDS */}
      <section className="people-container">

        {loading ? (
          <p className="people-empty">
            Loading registered users...
          </p>

        ) : error ? (
          <p className="people-empty">
            {error}
          </p>

        ) : filteredPeople.length > 0 ? (

          filteredPeople.map((person, index) => {
            const status = person.connectionStatus || "none";
            const isBusy = busyId === person._id;

            const skills = getSkillList(person.teachSkills);
            const learning = getSkillList(person.learnSkills);

            const initial = person.fullName
              ? person.fullName.charAt(0).toUpperCase()
              : "U";

            let buttonText = "Connect";
            let buttonClass = "";
            let disabled = false;

            if (status === "sent") {
              buttonText = "Request Sent";
              buttonClass = "request-sent";
              disabled = true;
            } else if (status === "accepted") {
              buttonText = "Already Connected";
              buttonClass = "request-sent";
              disabled = true;
            } else if (status === "received") {
              buttonText = "Request Received";
              buttonClass = "request-sent";
              disabled = true;
            }

            return (
              <div className="person-card" key={person._id}>

                {/* AVATAR */}
                <div className={`person-avatar ${colors[index % colors.length]}`}>
                  {initial}
                </div>

                {/* NAME */}
                <h3 title={person.fullName}>
                  {person.fullName || "Student"}
                </h3>

                {/* DEPARTMENT */}
                <p className="person-department" title={person.department}>
                  {person.department || "Department not added"}
                </p>

                {/* EMAIL */}
                <p className="person-email" title={person.email}>
                  {person.email || "Email not available"}
                </p>

                {/* BIO */}
                <p className="person-bio" title={person.bio}>
                  {person.bio || "No introduction added yet."}
                </p>

                {/* TEACHING SKILLS */}
                <div className="person-skills">
                  <h4>Skills They Know</h4>

                  <div className="skill-tags">
                    {skills.length > 0 ? (
                      skills.map((skill, i) => (
                        <span key={`${skill}-${i}`}>
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="skill-empty">
                        No skills added yet
                      </span>
                    )}
                  </div>
                </div>

                {/* LEARNING SKILLS */}
                <div className="person-skills">
                  <h4>Want to Learn</h4>

                  <div className="skill-tags learning-tags">
                    {learning.length > 0 ? (
                      learning.map((skill, i) => (
                        <span key={`${skill}-${i}`}>
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="skill-empty">
                        No skills added yet
                      </span>
                    )}
                  </div>
                </div>

                {/* CONNECT BUTTON */}
                <button
                  className={`connect-btn ${buttonClass}`}
                  type="button"
                  onClick={() => handleConnect(person._id)}
                  disabled={disabled || isBusy}
                >
                  {isBusy ? "Sending..." : buttonText}
                </button>

              </div>
            );
          })

        ) : (
          <p className="people-empty">
            {search
              ? "No registered members found for your search."
              : "No other users registered yet."}
          </p>
        )}

      </section>
    </div>
  );
}

export default FindPeople;


