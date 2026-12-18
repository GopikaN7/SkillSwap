
import { API_URL } from "../config.js";
import React, { useState, useEffect } from "react";
import { Sparkles, Star, GraduationCap, MessageCircle, User, BookOpen, X } from "lucide-react";
import "./Profile.css";

const API = API_URL;

function Profile() {
  const token = localStorage.getItem("skillswapToken");

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    department: "",
    bio: "",
    learnSkills: ""
  });

  const [skills, setSkills] = useState([]);
  const [skillInput, setSkillInput] = useState("");
  const [exchanges, setExchanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingSkill, setAddingSkill] = useState(false);

  const { name, email, department, bio, learnSkills } = profile;

  const firstLetter = name ? name.charAt(0).toUpperCase() : "U";

  const currentUser = JSON.parse(
    localStorage.getItem("skillswapUser") || "{}"
  );

  const currentUserId = String(currentUser._id || currentUser.id || "");

  const getId = (value) => {
    if (!value) return "";
    return String(value._id || value.id || value);
  };

  // PROFILE COMPLETION
  const completedFields = [
    department,
    bio,
    learnSkills,
    skills.length > 0 ? "added" : ""
  ].filter(field => String(field).trim() !== "").length;

  const completion = Math.round((completedFields / 4) * 100);

  // COMPLETED EXCHANGES
  const completedExchanges = exchanges.filter(
    exchange => exchange.status === "completed"
  );

  // RECEIVED REVIEWS
  const receivedReviews = exchanges.flatMap(exchange =>
    (exchange.reviews || [])
      .filter(review => {
        return getId(review.reviewer) !== currentUserId;
      })
      .map(review => ({
        ...review,
        exchangeId: exchange._id,
        teachSkill: exchange.teachSkill,
        learnSkill: exchange.learnSkill
      }))
  );

  const averageRating = receivedReviews.length
    ? (
        receivedReviews.reduce(
          (total, review) => total + Number(review.rating || 0),
          0
        ) / receivedReviews.length
      ).toFixed(1)
    : "0.0";

  // LOAD PROFILE, SKILLS AND EXCHANGES
  useEffect(() => {
    const fetchData = async () => {
      try {
        const headers = {
          Authorization: `Bearer ${token}`
        };

        const profileResponse = await fetch(`${API}/auth/me`, { headers });
        const profileData = await profileResponse.json();

        if (!profileResponse.ok) {
          throw new Error(profileData.message || "Unable to load profile");
        }

        setProfile({
          name: profileData.user.fullName || "",
          email: profileData.user.email || "",
          department: profileData.user.department || "",
          bio: profileData.user.bio || "",
          learnSkills: profileData.user.learnSkills || ""
        });

        localStorage.setItem(
          "skillswapUser",
          JSON.stringify(profileData.user)
        );

        const skillsResponse = await fetch(`${API}/skills/my-skills`, {
          headers
        });

        const skillsData = await skillsResponse.json();

        if (!skillsResponse.ok) {
          throw new Error(skillsData.message || "Unable to load skills");
        }

        setSkills(skillsData.skills || []);

        // LOAD EXCHANGES AND REVIEWS
        try {
          const exchangeResponse = await fetch(`${API}/exchanges`, {
            headers
          });

          const exchangeData = await exchangeResponse.json();

          if (exchangeResponse.ok) {
            setExchanges(exchangeData.exchanges || []);
          }
        } catch (exchangeError) {
          console.error("Exchange Fetch Error:", exchangeError);
        }

      } catch (error) {
        console.error("Profile Fetch Error:", error);
        alert(error.message || "Unable to load profile");
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [token]);

  // UPDATE PROFILE INPUT
  const handleChange = (e) => {
    const { name, value } = e.target;

    setProfile(previous => ({
      ...previous,
      [name]: value
    }));
  };

  // SAVE PROFILE
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const response = await fetch(`${API}/auth/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          department,
          bio,
          learnSkills
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Profile update failed");
      }

      setProfile({
        name: data.user.fullName || "",
        email: data.user.email || "",
        department: data.user.department || "",
        bio: data.user.bio || "",
        learnSkills: data.user.learnSkills || ""
      });

      localStorage.setItem(
        "skillswapUser",
        JSON.stringify(data.user)
      );

      alert("Profile saved successfully!");

    } catch (error) {
      console.error("Profile Update Error:", error);
      alert(error.message || "Unable to save profile");
    } finally {
      setSaving(false);
    }
  };

  // ADD SKILL
  const handleAddSkill = async () => {
    const enteredSkill = skillInput.trim();

    if (!enteredSkill) {
      alert("Please enter a skill name!");
      return;
    }

    if (!token) {
      alert("Please login again!");
      return;
    }

    try {
      setAddingSkill(true);

      const response = await fetch(`${API}/skills`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: enteredSkill
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to add skill");
      }

      if (!data.skill) {
        throw new Error("Skill was not returned by server");
      }

      setSkills(previous => [data.skill, ...previous]);
      setSkillInput("");

      alert("Skill added successfully!");

    } catch (error) {
      console.error("Add Skill Error:", error);
      alert(error.message || "Unable to add skill");
    } finally {
      setAddingSkill(false);
    }
  };

  // DELETE SKILL
  const handleDeleteSkill = async (skillId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to remove this skill?"
    );

    if (!confirmDelete) return;

    try {
      const response = await fetch(`${API}/skills/${skillId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete skill");
      }

      setSkills(previous =>
        previous.filter(skill => skill._id !== skillId)
      );

      alert("Skill removed successfully!");

    } catch (error) {
      console.error("Delete Skill Error:", error);
      alert(error.message || "Unable to remove skill");
    }
  };

  if (loading) {
    return <div className="profile-loading">Loading your profile...</div>;
  }

  if (!token) {
    return (
      <div className="profile-loading">
        Please login to view your profile.
      </div>
    );
  }

  return (
    <div className="profile-page">
      <div className="profile-container">

        {/* HEADER */}
        <div className="profile-header">
          <div>
            <p className="profile-eyebrow">YOUR PERSONAL SPACE</p>
            <h1>My Profile</h1>
            <p>Manage your identity and showcase your skills.</p>
          </div>
          <div className="header-decoration"><Sparkles size={48} aria-hidden="true" /></div>
        </div>

        {/* PROFILE HERO */}
        <section className="profile-hero">
          <div className="profile-identity">
            <div className="profile-avatar">{firstLetter}</div>

            <div className="profile-identity-info">
              <h2>{name || "Your Name"}</h2>
              <p>{email || "Your Email"}</p>
              <span className="student-badge"><Sparkles size={14} aria-hidden="true" /> SkillSwap Member</span>
            </div>
          </div>

          <div className="profile-completion">
            <div className="completion-heading">
              <span>Profile completion</span>
              <strong>{completion}%</strong>
            </div>

            <div className="completion-track">
              <div
                className="completion-fill"
                style={{ width: `${completion}%` }}
              />
            </div>

            <small>Complete your details to build your profile.</small>
          </div>
        </section>

        {/* STUDENT PERFORMANCE */}
        <section className="profile-stats">
          <div className="profile-stat-card">
            <div className="stat-icon"></div>
            <div>
              <h3>{averageRating}</h3>
              <p>Average Rating</p>
              <small>{receivedReviews.length} reviews received</small>
            </div>
          </div>

          <div className="profile-stat-card">
            <div className="stat-icon">“</div>
            <div>
              <h3>{completedExchanges.length}</h3>
              <p>Completed Exchanges</p>
              <small>Successful skill exchanges</small>
            </div>
          </div>

          <div className="profile-stat-card">
            <div className="stat-icon">’</div>
            <div>
              <h3>{receivedReviews.length}</h3>
              <p>Feedback Received</p>
              <small>From other students</small>
            </div>
          </div>
        </section>

        <form onSubmit={handleSubmit}>

          {/* PERSONAL INFORMATION */}
          <section className="profile-section">
            <div className="section-heading">
              <div className="section-icon">‘</div>
              <div>
                <h3>Personal Information</h3>
                <p>Your basic student details</p>
              </div>
            </div>

            <div className="profile-form-grid">
              <div className="profile-field">
                <label>Full Name</label>
                <input type="text" value={name} readOnly />
                <small>Name cannot be changed here.</small>
              </div>

              <div className="profile-field">
                <label>Email Address</label>
                <input type="email" value={email} readOnly />
                <small>Email cannot be changed here.</small>
              </div>

              <div className="profile-field full-field">
                <label>Department</label>
                <input
                  type="text"
                  name="department"
                  placeholder="Example: Computer Science Engineering"
                  value={department}
                  onChange={handleChange}
                />
              </div>

              <div className="profile-field full-field">
                <label>About Me</label>
                <textarea
                  name="bio"
                  placeholder="Introduce yourself, your interests and goals..."
                  value={bio}
                  onChange={handleChange}
                  rows="4"
                />
              </div>
            </div>
          </section>

          {/* TEACH SKILLS */}
          <section className="profile-section">
            <div className="section-heading">
              <div className="section-icon">“</div>
              <div>
                <h3>Skills I Can Teach</h3>
                <p>Share your knowledge with other students</p>
              </div>
            </div>

            <div className="skill-input-row">
              <input
                type="text"
                className="skill-name-input"
                placeholder="Enter your skill name (Example: Python, Java, Photoshop...)"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddSkill();
                  }
                }}
                disabled={addingSkill}
              />

              <button
                type="button"
                className="add-skill-btn"
                onClick={handleAddSkill}
                disabled={addingSkill}
              >
                {addingSkill ? "Adding..." : "+ Add Skill"}
              </button>
            </div>

            <div className="my-skills-list">
              {skills.length > 0 ? (
                skills.map(skill => (
                  <div className="my-skill-item" key={skill._id}>
                    <span className="skill-tag-name"><Sparkles size={12} aria-hidden="true" /> {skill.name}</span>

                    <button
                      type="button"
                      className="remove-skill-btn"
                      onClick={() => handleDeleteSkill(skill._id)}
                      title="Remove skill"
                    ><X size={14} aria-hidden="true" /></button>
                  </div>
                ))
              ) : (
                <p className="empty-skills">
                  No skills added yet. Add your first skill!
                </p>
              )}
            </div>
          </section>

          {/* LEARN SKILLS */}
          <section className="profile-section">
            <div className="section-heading">
              <div className="section-icon">“</div>
              <div>
                <h3>Skills I Want to Learn</h3>
                <p>Tell others what you would like to explore</p>
              </div>
            </div>

            <div className="profile-field">
              <label>Your learning interests</label>
              <input
                type="text"
                name="learnSkills"
                placeholder="Example: React, UI/UX Design, Java"
                value={learnSkills}
                onChange={handleChange}
              />
            </div>
          </section>

          {/* SAVE BUTTON */}
          <div className="profile-save-area">
            <p>Make sure your details are correct before saving.</p>

            <button
              type="submit"
              className="profile-save-btn"
              disabled={saving}
            >
              {saving ? "Saving Profile..." : "Save Profile"}
            </button>
          </div>
        </form>

        {/* STUDENT FEEDBACK */}
        <section className="profile-section reviews-section">
          <div className="section-heading">
            <div className="section-icon"></div>
            <div>
              <h3>Student Feedback</h3>
              <p>What other students say about learning with you</p>
            </div>
          </div>

          {receivedReviews.length > 0 ? (
            <div className="profile-reviews-list">
              {receivedReviews.map((review, index) => (
                <div
                  className="profile-review-card"
                  key={`${review.exchangeId}-${index}`}
                >
                  <div className="review-card-top">
                    <div className="reviewer-avatar">
                      {(review.reviewer?.fullName || "S")
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div className="reviewer-details">
                      <h4>
                        {review.reviewer?.fullName || "Student"}
                      </h4>
                      <p>
                        {review.teachSkill || "Skill"} Exchange
                      </p>
                    </div>

                    <div className="review-rating">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={14} fill={i < Number(review.rating || 0) ? "currentColor" : "none"} aria-hidden="true" />
                      ))}
                    </div>
                  </div>

                  <p className="review-comment">
                    {review.feedback || "No written feedback provided."}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-profile-reviews">
              <span>’</span>
              <h4>No feedback received yet</h4>
              <p>
                Complete a skill exchange and receive feedback from
                other students. Your reviews will appear here.
              </p>
            </div>
          )}
        </section>

      </div>
    </div>
  );
}

export default Profile;


