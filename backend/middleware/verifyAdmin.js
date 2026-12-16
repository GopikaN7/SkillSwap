const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Protect admin-only routes.
// Verifies JWT, confirms the user exists, is not blocked, and has role=admin
// in MongoDB. Never trust the frontend role alone.
const verifyAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Admin access denied. Please log in."
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id || decoded.userId;

    if (!userId) {
      return res.status(401).json({
        message: "Invalid or expired admin session."
      });
    }

    const user = await User.findById(userId).select(
      "fullName email role isBlocked createdAt"
    );

    if (!user) {
      return res.status(401).json({
        message: "Invalid or expired admin session."
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        message: "This admin account is blocked."
      });
    }

    if (user.role !== "admin") {
      return res.status(403).json({
        message: "Admin access only."
      });
    }

    req.admin = user;
    req.user = {
      ...decoded,
      id: String(user._id),
      userId: String(user._id),
      role: user.role
    };

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired admin session."
    });
  }
};

module.exports = verifyAdmin;
