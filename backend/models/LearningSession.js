
const mongoose = require("mongoose");

const learningSessionSchema = new mongoose.Schema({
    requester: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    sessionType: {
        type: String,
        enum: ["online", "in_person"],
        required: true
    },

    sessionDate: {
        type: String,
        required: true
    },

    sessionTime: {
        type: String,
        required: true
    },

    duration: {
        type: Number,
        required: true
    },

    sessionNote: {
        type: String,
        default: ""
    },

    status: {
        type: String,
        enum: ["pending", "accepted", "rejected"],
        default: "pending"
    }

}, { timestamps: true });

module.exports = mongoose.model(
    "LearningSession",
    learningSessionSchema
);
