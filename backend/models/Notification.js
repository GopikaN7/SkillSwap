
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    type: {
      type: String,
      enum: [
        "connection_request",
        "connection_accepted",
        "connection_rejected",
        "exchange_request",
        "exchange_accepted",
        "exchange_rejected",
        "new_message",
        "learning_plan"
      ],
      required: true
    },

    message: {
      type: String,
      required: true,
      trim: true
    },

    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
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

module.exports = mongoose.model(
  "Notification",
  notificationSchema
);
