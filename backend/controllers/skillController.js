
const Skill = require("../models/Skill");

// ADD NEW SKILL
const addSkill = async (req, res) => {
    try {
        const { name, category, description } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                message: "Skill name is required!"
            });
        }

        // Get logged-in user's ID from JWT
        const userId = req.user.id;

        const cleanName = name.trim();
        const cleanCategory =
            typeof category === "string" && category.trim()
                ? category.trim()
                : "Other";

        const cleanDescription =
            typeof description === "string" && description.trim()
                ? description.trim()
                : `${cleanName} skill`;

        // Prevent duplicate skill for the same user
        const existingSkill = await Skill.findOne({
            user: userId,
            name: {
                $regex: `^${cleanName}$`,
                $options: "i"
            }
        });

        if (existingSkill) {
            return res.status(409).json({
                message: "You have already added this skill!"
            });
        }

        // Create new skill
        const newSkill = new Skill({
            name: cleanName,
            category: cleanCategory,
            description: cleanDescription,
            icon: "✨",
            user: userId
        });

        await newSkill.save();

        const savedSkill = await Skill.findById(newSkill._id)
            .populate("user", "fullName email");

        return res.status(201).json({
            message: "Skill added successfully!",
            skill: savedSkill
        });

    } catch (error) {
        console.log("Add Skill Error:", error);

        return res.status(500).json({
            message: "Unable to add skill."
        });
    }
};


// GET ALL SKILLS
const getSkills = async (req, res) => {
    try {
        const skills = await Skill.find()
            .populate("user", "fullName email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "Skills fetched successfully!",
            skills
        });

    } catch (error) {
        console.log("Get Skills Error:", error);

        return res.status(500).json({
            message: "Unable to fetch skills."
        });
    }
};


// GET LOGGED-IN USER'S SKILLS
const getMySkills = async (req, res) => {
    try {
        const userId = req.user.id;

        const skills = await Skill.find({
            user: userId
        })
            .populate("user", "fullName email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "My skills fetched successfully!",
            skills
        });

    } catch (error) {
        console.log("Get My Skills Error:", error);

        return res.status(500).json({
            message: "Unable to fetch your skills."
        });
    }
};


// DELETE MY SKILL
const deleteSkill = async (req, res) => {
    try {
        const userId = req.user.id;

        const skill = await Skill.findOneAndDelete({
            _id: req.params.id,
            user: userId
        });

        if (!skill) {
            return res.status(404).json({
                message: "Skill not found!"
            });
        }

        return res.status(200).json({
            message: "Skill deleted successfully!"
        });

    } catch (error) {
        console.log("Delete Skill Error:", error);

        return res.status(500).json({
            message: "Unable to delete skill."
        });
    }
};


// EXPORT CONTROLLERS
module.exports = {
    addSkill,
    getSkills,
    getMySkills,
    deleteSkill
};
