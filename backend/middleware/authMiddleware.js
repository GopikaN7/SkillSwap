
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const authMiddleware = async (req, res, next) => {
    try {

        // Get token from request header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Access denied! Please login."
            });
        }

        const token = authHeader.split(" ")[1];

        // Verify token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // The JWT payload is signed as { id: user._id }.
        // Normalize both keys so every controller can safely read
        // either req.user.id or req.user.userId.
        const userId = decoded.id || decoded.userId;

        if (!userId) {
            return res.status(401).json({
                message: "Invalid or expired token!"
            });
        }

        // Confirm user still exists and is not blocked.
        const user = await User.findById(userId).select("role isBlocked");

        if (!user) {
            return res.status(401).json({
                message: "Invalid or expired token!"
            });
        }

        if (user.isBlocked) {
            return res.status(403).json({
                message: "Your account has been blocked. Please contact the admin."
            });
        }

        // Store logged-in user details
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
            message: "Invalid or expired token!"
        });

    }
};

module.exports = authMiddleware;
