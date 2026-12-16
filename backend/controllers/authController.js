
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const {
    sendPasswordResetOTP,
    describeMailError
} = require("../config/mailer");

// ==========================================
// PASSWORD RESET SETTINGS
// ==========================================

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 10;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BAD_OTP_MESSAGE =
    "Invalid or expired OTP. Please request a new OTP.";

const GENERIC_OTP_MESSAGE =
    "If an account with that email exists, a 6-digit OTP has been sent.";

const RESET_FIELDS =
    "+resetOTP +resetOTPExpiry +resetOTPAttempts +resetOTPLastSentAt";

const normalizeEmail = (value) =>
    typeof value === "string"
        ? value.trim().toLowerCase()
        : "";

const normalizeOTP = (value) =>
    value === undefined || value === null
        ? ""
        : String(value).trim();

function clearResetCredentials(
    user,
    { keepLastSentAt = true } = {}
) {
    user.resetOTP = null;
    user.resetOTPExpiry = null;
    user.resetOTPAttempts = 0;

    if (!keepLastSentAt) {
        user.resetOTPLastSentAt = null;
    }
}

function isExpired(user) {
    return (
        !user.resetOTPExpiry ||
        user.resetOTPExpiry.getTime() <= Date.now()
    );
}

// ==========================================
// SIGNUP
// ==========================================

const signup = async (req, res) => {
    try {
        const { fullName, email, password } = req.body;

        if (!fullName || !email || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        const normalizedEmail = normalizeEmail(email);

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({
                message: "Please enter a valid email address"
            });
        }

        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters"
            });
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({
                message: "Password must not exceed 72 bytes"
            });
        }

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(400).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(
            password,
            BCRYPT_ROUNDS
        );

        // Public signup can ONLY create student accounts.
        const user = await User.create({
            fullName,
            email: normalizedEmail,
            password: hashedPassword,
            role: "student"
        });

        return res.status(201).json({
            message: "Signup successful",
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Signup Error:", error);

        return res.status(500).json({
            message: "Signup failed"
        });
    }
};

// ==========================================
// LOGIN
// ==========================================

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: normalizeEmail(email)
        });

        // CHECK WHETHER ACCOUNT EXISTS
        if (!user) {
            return res.status(404).json({
                message: "Account not found! Please Sign Up first to continue."
            });
        }

        // CHECK BLOCKED ACCOUNT
        if (user.isBlocked) {
            return res.status(403).json({
                message: "Your account has been blocked. Please contact the admin."
            });
        }

        // CHECK PASSWORD
        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                message: "Incorrect password! Please try again."
            });
        }

        // GENERATE TOKEN
        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        return res.json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role || "student"
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            message: "Login failed"
        });
    }
};

// ==========================================
// FORGOT PASSWORD - SEND OTP
// ==========================================

const forgotPassword = async (req, res) => {
    try {
        const email = normalizeEmail(req.body?.email);

        if (!email || !EMAIL_REGEX.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email address"
            });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(200).json({
                message: GENERIC_OTP_MESSAGE,
                expiresInSeconds: OTP_TTL_MS / 1000
            });
        }

        // OTP resend cooldown
        if (
            user.resetOTPLastSentAt &&
            Date.now() - user.resetOTPLastSentAt.getTime() <
                OTP_RESEND_COOLDOWN_MS
        ) {
            const retryAfter = Math.ceil(
                (
                    OTP_RESEND_COOLDOWN_MS -
                    (Date.now() - user.resetOTPLastSentAt.getTime())
                ) / 1000
            );

            res.setHeader(
                "Retry-After",
                String(Math.max(1, retryAfter))
            );

            return res.status(429).json({
                message: `Please wait ${Math.max(1, retryAfter)} seconds before requesting another OTP.`,
                retryAfter: Math.max(1, retryAfter)
            });
        }

        // Generate secure 6-digit OTP
        const otp = crypto.randomInt(
            100000,
            1000000
        ).toString();

        // Store hashed OTP
        user.resetOTP = await bcrypt.hash(
            otp,
            BCRYPT_ROUNDS
        );

        user.resetOTPExpiry = new Date(
            Date.now() + OTP_TTL_MS
        );

        user.resetOTPAttempts = 0;
        user.resetOTPLastSentAt = new Date();

        await user.save();

        try {
            await sendPasswordResetOTP({
                to: email,
                otp,
                expiresInMinutes: OTP_TTL_MS / (60 * 1000)
            });

        } catch (mailError) {
            console.error(
                "Password reset email error:",
                describeMailError(mailError)
            );

            clearResetCredentials(user, {
                keepLastSentAt: false
            });

            await user.save();

            return res.status(500).json({
                message: "Unable to send OTP right now. Please try again later."
            });
        }

        return res.status(200).json({
            message: GENERIC_OTP_MESSAGE,
            expiresInSeconds: OTP_TTL_MS / 1000
        });

    } catch (error) {
        console.error(
            "Forgot Password Error:",
            describeMailError(error)
        );

        return res.status(500).json({
            message: "Unable to process your request. Please try again later."
        });
    }
};

// ==========================================
// VERIFY OTP
// ==========================================

const verifyOTP = async (req, res) => {
    try {
        const email = normalizeEmail(req.body?.email);
        const otp = normalizeOTP(req.body?.otp);

        if (
            !email ||
            !EMAIL_REGEX.test(email) ||
            !/^\d{6}$/.test(otp)
        ) {
            return res.status(400).json({
                message: "Enter a valid email address and 6-digit OTP"
            });
        }

        const user = await User.findOne({
            email
        }).select(RESET_FIELDS);

        if (!user || !user.resetOTP || isExpired(user)) {
            if (
                user &&
                (user.resetOTP || user.resetOTPExpiry)
            ) {
                clearResetCredentials(user);
                await user.save();
            }

            return res.status(400).json({
                message: BAD_OTP_MESSAGE
            });
        }

        const attempts = user.resetOTPAttempts || 0;

        if (attempts >= OTP_MAX_ATTEMPTS) {
            clearResetCredentials(user);
            await user.save();

            return res.status(400).json({
                message: BAD_OTP_MESSAGE
            });
        }

        const isValidOTP = await bcrypt.compare(
            otp,
            user.resetOTP
        );

        if (!isValidOTP) {
            user.resetOTPAttempts = attempts + 1;

            if (
                user.resetOTPAttempts >= OTP_MAX_ATTEMPTS
            ) {
                clearResetCredentials(user);
            }

            await user.save();

            return res.status(400).json({
                message: BAD_OTP_MESSAGE
            });
        }

        user.resetOTPAttempts = 0;

        await user.save();

        return res.status(200).json({
            message: "OTP verified successfully"
        });

    } catch (error) {
        console.error("Verify OTP Error:", error);

        return res.status(500).json({
            message: "OTP verification failed. Please try again later."
        });
    }
};

// ==========================================
// RESET PASSWORD
// ==========================================

const resetPassword = async (req, res) => {
    try {
        const email = normalizeEmail(req.body?.email);
        const otp = normalizeOTP(req.body?.otp);

        const {
            newPassword,
            confirmPassword
        } = req.body;

        if (
            !email ||
            !EMAIL_REGEX.test(email) ||
            !/^\d{6}$/.test(otp)
        ) {
            return res.status(400).json({
                message: "Enter a valid email address and 6-digit OTP"
            });
        }

        if (
            typeof newPassword !== "string" ||
            !newPassword
        ) {
            return res.status(400).json({
                message: "New password is required"
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters"
            });
        }

        if (Buffer.byteLength(newPassword, "utf8") > 72) {
            return res.status(400).json({
                message: "Password must not exceed 72 bytes"
            });
        }

        if (
            confirmPassword !== undefined &&
            newPassword !== confirmPassword
        ) {
            return res.status(400).json({
                message: "Passwords do not match"
            });
        }

        const user = await User.findOne({
            email
        }).select(RESET_FIELDS);

        if (!user || !user.resetOTP || isExpired(user)) {
            if (
                user &&
                (user.resetOTP || user.resetOTPExpiry)
            ) {
                clearResetCredentials(user);
                await user.save();
            }

            return res.status(400).json({
                message: BAD_OTP_MESSAGE
            });
        }

        const attempts = user.resetOTPAttempts || 0;

        if (attempts >= OTP_MAX_ATTEMPTS) {
            clearResetCredentials(user);
            await user.save();

            return res.status(400).json({
                message: BAD_OTP_MESSAGE
            });
        }

        const isValidOTP = await bcrypt.compare(
            otp,
            user.resetOTP
        );

        if (!isValidOTP) {
            user.resetOTPAttempts = attempts + 1;

            if (
                user.resetOTPAttempts >= OTP_MAX_ATTEMPTS
            ) {
                clearResetCredentials(user);
            }

            await user.save();

            return res.status(400).json({
                message: BAD_OTP_MESSAGE
            });
        }

        user.password = await bcrypt.hash(
            newPassword,
            BCRYPT_ROUNDS
        );

        // OTP can only be used once
        clearResetCredentials(user, {
            keepLastSentAt: false
        });

        await user.save();

        return res.status(200).json({
            message: "Password reset successful. You can now log in with your new password."
        });

    } catch (error) {
        console.error("Reset Password Error:", error);

        return res.status(500).json({
            message: "Password reset failed. Please try again later."
        });
    }
};

// ==========================================
// GET LOGGED-IN USER
// ==========================================

const getMe = async (req, res) => {
    try {
        const user = await User.findById(
            req.user.id
        ).select("-password -resetOTP -resetOTPExpiry -resetOTPAttempts -resetOTPLastSentAt");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.json({ user });

    } catch (error) {
        console.error("Get User Error:", error);

        return res.status(500).json({
            message: "Failed to get user"
        });
    }
};

// ==========================================
// UPDATE PROFILE
// ==========================================

const updateProfile = async (req, res) => {
    try {
        const allowedFields = [
            "fullName",
            "department",
            "bio",
            "teachSkills",
            "learnSkills",
            "college",
            "yearOfStudy",
            "portfolio"
        ];

        const updates = {};

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });

        const user = await User.findByIdAndUpdate(
            req.user.id,
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        ).select("-password -resetOTP -resetOTPExpiry -resetOTPAttempts -resetOTPLastSentAt");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.json({
            message: "Profile updated successfully",
            user
        });

    } catch (error) {
        console.error("Update Profile Error:", error);

        return res.status(500).json({
            message: "Profile update failed"
        });
    }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
    signup,
    login,
    forgotPassword,
    verifyOTP,
    resetPassword,
    getMe,
    updateProfile
};
