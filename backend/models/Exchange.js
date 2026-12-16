
const mongoose = require("mongoose");

const exchangeSchema = new mongoose.Schema(
  {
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

    teachSkill: {
      type: String,
      required: true,
      trim: true
    },

    learnSkill: {
      type: String,
      required: true,
      trim: true
    },

    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "in-progress", "completed"],
      default: "pending"
    },

    // Both students must confirm completion
    requesterCompleted: {
      type: Boolean,
      default: false
    },

    receiverCompleted: {
      type: Boolean,
      default: false
    },

    // Learning type: chat or scheduled session
    learningType: {
      type: String,
      enum: ["chat", "session"],
      default: "chat"
    },

    // Rating and feedback
    reviews: [
      {
        reviewer: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true
        },

        rating: {
          type: Number,
          required: true,
          min: 1,
          max: 5
        },

        feedback: {
          type: String,
          trim: true,
          maxlength: 500,
          default: ""
        },

        createdAt: {
          type: Date,
          default: Date.now
        }
      }
    ]
  },
  { timestamps: true }
);

// Prevent duplicate reviews from the same student
exchangeSchema.path("reviews").validate(function (reviews) {
  const reviewerIds = reviews.map(review =>
    review.reviewer.toString()
  );

  return reviewerIds.length === new Set(reviewerIds).size;
}, "A student can submit only one review per exchange.");

module.exports = mongoose.model("Exchange", exchangeSchema);
