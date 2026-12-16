
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({

    fullName: {
        type: String,
        required: true,
        trim: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    password: {
        type: String,
        required: true
    },

    // User Role
    role: {
        type: String,
        enum: ["student", "admin"],
        default: "student"
    },

    // Admin can block/unblock student accounts.
    // Default false means existing users are unaffected.
    isBlocked: {
        type: Boolean,
        default: false
    },

    // Password reset state
    resetOTP: {
        type: String,
        default: null,
        select: false
    },

    resetOTPExpiry: {
        type: Date,
        default: null,
        select: false
    },

    resetOTPAttempts: {
        type: Number,
        default: 0,
        select: false
    },

    resetOTPLastSentAt: {
        type: Date,
        default: null,
        select: false
    },

    // Profile Details
    department: {
        type: String,
        default: ""
    },

    bio: {
        type: String,
        default: ""
    },

    teachSkills: {
        type: String,
        default: ""
    },

    learnSkills: {
        type: String,
        default: ""
    },

    // Student Education
    college: {
        type: String,
        default: ""
    },

    yearOfStudy: {
        type: String,
        default: ""
    },

    // Student Portfolio
    portfolio: {
        type: Boolean,
        default: true
    },

    // Certificates
    certificates: [
        {
            title: {
                type: String,
                required: true
            },
            organization: {
                type: String,
                default: ""
            },
            issueDate: {
                type: String,
                default: ""
            },
            fileUrl: {
                type: String,
                required: true
            },
            fileType: {
                type: String,
                default: ""
            }
        }
    ],

    // Achievements
    achievements: [
        {
            title: String,
            description: String,
            date: String
        }
    ],

    // Student Projects
    projects: [
        {
            projectName: String,
            description: String,
            technologies: String,
            githubLink: String,
            liveLink: String
        }
    ]

}, { timestamps: true });

const User = mongoose.model("User", userSchema);

module.exports = User;
