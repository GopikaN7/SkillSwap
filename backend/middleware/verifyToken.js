
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const verifyToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (
            !authHeader ||
            !authHeader.startsWith("Bearer ")
        ) {
            return res.status(401).json({
                message: "Access denied. Token required."
            });
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const userId = decoded.id || decoded.userId;

        if (!userId) {
            return res.status(401).json({
                message: "Invalid or expired token."
            });
        }

        // Confirm the user still exists and is not blocked.
        // This keeps existing auth behavior while making admin
        // block/unblock effective.
        const user = await User.findById(userId).select("role isBlocked");

        if (!user) {
            return res.status(401).json({
                message: "Invalid or expired token."
            });
        }

        if (user.isBlocked) {
            return res.status(403).json({
                message: "Your account has been blocked. Please contact the admin."
            });
        }

        req.user = {
            ...decoded,
            id: String(userId),
            userId: String(userId),
            role: user.role || "student",
            isBlocked: Boolean(user.isBlocked)
        };

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token."
        });
    }
};

module.exports = verifyToken;
