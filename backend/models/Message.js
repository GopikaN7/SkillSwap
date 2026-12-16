
const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
    {
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        receiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        // Optional learning-plan context. General chat keeps this null,
        // while a plan chat only reads/writes messages for that plan.
        plan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "LearningPlan",
            default: null
        },

        // Text message
        message: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: ""
        },

        // Message type
        messageType: {
            type: String,
            enum: ["text", "image", "file"],
            default: "text"
        },

        // Uploaded file details
        fileUrl: {
            type: String,
            default: ""
        },

        fileName: {
            type: String,
            default: ""
        },

        fileType: {
            type: String,
            default: ""
        },

        fileSize: {
            type: Number,
            default: 0
        },

        isRead: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

const Message = mongoose.model("Message", messageSchema);

module.exports = Message;
