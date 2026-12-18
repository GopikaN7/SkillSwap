
import { API_URL } from "../config.js";
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Sparkles, X } from "lucide-react";
import "./MySkills.css";

const API = API_URL;

function MySkills() {
  const navigate = useNavigate();
  const token = localStorage.getItem("skillswapToken");

  const [skill, setSkill] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");

  // LOAD MY SKILLS FROM THE BACKEND
  useEffect(() => {
    const fetchMySkills = async () => {
      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API}/skills/my-skills`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load your skills.");
        }

        setSkills(Array.isArray(data.skills) ? data.skills : []);

      } catch (err) {
        setError(err.message || "Unable to load your skills.");
      } finally {
        setLoading(false);
      }
    };

    fetchMySkills();
  }, [token, navigate]);

  async function addSkill(e) {
    e.preventDefault();

    if (!skill.trim() || !category || !description.trim()) {
      alert("Please fill all fields");
      return;
    }

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    try {
      setAdding(true);
      setError("");

      const response = await fetch(`${API}/skills`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: skill.trim(),
          category,
          description: description.trim()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to add skill.");
      }

      if (!data.skill) {
        throw new Error("Skill was not returned by the server.");
      }

      setSkills((previousSkills) => [data.skill, ...previousSkills]);

      setSkill("");
      setCategory("");
      setDescription("");

    } catch (err) {
      setError(err.message || "Unable to add skill.");
    } finally {
      setAdding(false);
    }
  }

  async function deleteSkill(skillId) {
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    try {
      setDeletingId(skillId);
      setError("");

      const response = await fetch(`${API}/skills/${skillId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete skill.");
      }

      setSkills((previousSkills) =>
        previousSkills.filter((item) => item._id !== skillId)
      );

    } catch (err) {
      setError(err.message || "Unable to delete skill.");
    } finally {
      setDeletingId("");
    }
  }

  return (
    <div className="my-skills-page">

      <div className="skills-header">
        <div>
          <h1>My Skills</h1>
          <p>Share your knowledge and help others grow.</p>
        </div>

        <div className="skills-count">
          <span>{skills.length}</span>
          <p>Skills Added</p>
        </div>
      </div>

      <div className="add-skill-section">
        <h2><Plus size={20} aria-hidden="true" /> Add a New Skill</h2>
        <p>What can you teach to other students?</p>

        <form onSubmit={addSkill}>

          <label>Skill Name</label>
          <input
            type="text"
            placeholder="Example: Python Programming"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            required
          />

          <label>Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            required
          >
            <option value="">Select Category</option>
            <option value="Programming">Programming</option>
            <option value="Design">Design</option>
            <option value="Communication">Communication</option>
            <option value="Technology">Technology</option>
            <option value="Others">Others</option>
          </select>

          <label>Description</label>
          <textarea
            placeholder="Explain what you can teach..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />

          <button type="submit" className="add-skill-btn" disabled={adding}>
            {adding ? "Adding..." : "+ Add Skill"}
          </button>

        </form>
      </div>

      <div className="added-skills-section">
        <h2>My Added Skills</h2>
        <p>Your shared knowledge appears here.</p>

        {loading ? (
          <div className="empty-skills">
            <h3>Loading your skills...</h3>
          </div>
        ) : error ? (
          <div className="empty-skills">
            <h3>{error}</h3>
            <p>Please make sure the backend server is running.</p>
          </div>
        ) : skills.length === 0 ? (
          <div className="empty-skills">
            <div className="empty-icon"><Sparkles size={28} aria-hidden="true" /></div>
            <h3>No skills added yet!</h3>
            <p>Add your first skill and start sharing your knowledge.</p>
          </div>
        ) : (
          <div className="my-skills-grid">
            {skills.map((item) => (
              <div className="my-skill-card" key={item._id}>
                <div className="skill-card-top">
                  <span className="skill-symbol"><Sparkles size={16} aria-hidden="true" /></span>
                  <span className="category-tag">{item.category}</span>
                </div>

                <h3>{item.name}</h3>
                <p>{item.description}</p>

                <button
                  className="delete-skill-btn"
                  onClick={() => deleteSkill(item._id)}
                  disabled={deletingId === item._id}
                >
                  {deletingId === item._id ? "Deleting..." : "Delete Skill"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}

export default MySkills;


