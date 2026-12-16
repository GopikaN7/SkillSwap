
const express = require("express");
const router = express.Router();

const {
    addSkill,
    getSkills,
    getMySkills,
    deleteSkill
} = require("../controllers/skillController");

const verifyToken = require("../middleware/verifyToken");

// Add a new skill
router.post("/", verifyToken, addSkill);

// Get all students' skills
router.get("/", verifyToken, getSkills);

// Get only logged-in user's skills
router.get("/my-skills", verifyToken, getMySkills);

// Delete logged-in user's skill
router.delete("/:id", verifyToken, deleteSkill);

module.exports = router;
