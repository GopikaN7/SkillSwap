const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const normalizeEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

// ADMIN LOGIN (separate from student login)
const adminLogin = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required."
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid admin email or password."
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        message: "This admin account is blocked."
      });
    }

    // Only DB-confirmed admins can use the admin login.
    if (user.role !== "admin") {
      return res.status(403).json({
        message: "Admin access only. Please use the student login."
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid admin email or password."
      });
    }

    const token = jwt.sign(
      { id: user._id, role: "admin" },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      message: "Admin login successful.",
      token,
      admin: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error("Admin Login Error:", error);
    return res.status(500).json({
      message: "Admin login failed."
    });
  }
};

// ADMIN PROFILE (verified from DB)
const getAdminProfile = async (req, res) => {
  try {
    const admin = await User.findById(req.admin._id).select(
      "fullName email role createdAt isBlocked"
    );

    if (!admin || admin.role !== "admin") {
      return res.status(404).json({ message: "Admin not found." });
    }

    return res.json({ admin });
  } catch (error) {
    console.error("Get Admin Profile Error:", error);
    return res.status(500).json({
      message: "Unable to load admin profile."
    });
  }
};

module.exports = { adminLogin, getAdminProfile };
