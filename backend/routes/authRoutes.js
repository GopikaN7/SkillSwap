
const express = require("express");
const router = express.Router();

const {
    signup,
    login,
    getMe,
    updateProfile,
    forgotPassword,
    verifyOTP,
    resetPassword
} = require("../controllers/authController");

const validateSignup = require("../middleware/validateSignup");
const verifyToken = require("../middleware/verifyToken");
const { createRateLimiter } = require("../middleware/rateLimiter");

// ==========================================
// OTP RATE LIMITS
// ==========================================

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_MINUTE = 60 * 1000;

const ipKey = (prefix) => (req) =>
    `${prefix}:ip:${req.ip || "unknown"}`;

const emailKey = (prefix) => (req) => {
    const email =
        typeof req.body?.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";

    return email ? `${prefix}:email:${email}` : null;
};

const forgotPasswordIpLimiter = createRateLimiter({
    windowMs: FIFTEEN_MINUTES,
    max: 5,
    message: "Too many OTP requests. Please try again after 15 minutes.",
    keyGenerator: ipKey("forgot-password")
});

const forgotPasswordEmailLimiter = createRateLimiter({
    windowMs: FIFTEEN_MINUTES,
    max: 3,
    message: "Too many OTP requests for this email. Please try again later.",
    keyGenerator: emailKey("forgot-password")
});

const forgotPasswordCooldownLimiter = createRateLimiter({
    windowMs: ONE_MINUTE,
    max: 1,
    message: "Please wait 60 seconds before requesting another OTP.",
    keyGenerator: emailKey("forgot-password-cooldown")
});

const verifyOTPIpLimiter = createRateLimiter({
    windowMs: FIFTEEN_MINUTES,
    max: 20,
    message: "Too many OTP verification attempts. Please try again later.",
    keyGenerator: ipKey("verify-otp")
});

const verifyOTPEmailLimiter = createRateLimiter({
    windowMs: FIFTEEN_MINUTES,
    max: 10,
    message: "Too many OTP verification attempts for this email. Please request a new OTP later.",
    keyGenerator: emailKey("verify-otp")
});

const resetPasswordIpLimiter = createRateLimiter({
    windowMs: FIFTEEN_MINUTES,
    max: 20,
    message: "Too many password reset attempts. Please try again later.",
    keyGenerator: ipKey("reset-password")
});

const resetPasswordEmailLimiter = createRateLimiter({
    windowMs: FIFTEEN_MINUTES,
    max: 10,
    message: "Too many password reset attempts for this email. Please try again later.",
    keyGenerator: emailKey("reset-password")
});

// ==========================================
// ROUTES
// ==========================================

// Signup
router.post("/signup", validateSignup, signup);

// Login
router.post("/login", login);

// Forgot Password (send OTP)
router.post(
    "/forgot-password",
    forgotPasswordIpLimiter,
    forgotPasswordEmailLimiter,
    forgotPasswordCooldownLimiter,
    forgotPassword
);

// Verify OTP
router.post(
    "/verify-otp",
    verifyOTPIpLimiter,
    verifyOTPEmailLimiter,
    verifyOTP
);

// Reset Password
router.post(
    "/reset-password",
    resetPasswordIpLimiter,
    resetPasswordEmailLimiter,
    resetPassword
);

// Get logged-in user
router.get("/me", verifyToken, getMe);

// Update profile
router.put("/profile", verifyToken, updateProfile);

module.exports = router;
