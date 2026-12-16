
const mongoose = require("mongoose");

const learningPlanSchema = new mongoose.Schema(
  {
    exchange: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exchange",
      required: true
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    title: {
      type: String,
      required: true,
      trim: true
    },

    topics: [
      {
        name: {
          type: String,
          required: true,
          trim: true
        },
        completed: {
          type: Boolean,
          default: false
        }
      }
    ],

    // Scheduled learning session for this plan
    sessionDate: {
      type: String,
      default: ""
    },

    sessionTime: {
      type: String,
      default: ""
    },

    sessionNote: {
      type: String,
      trim: true,
      default: ""
    },

    // A plan is complete only when the learner marks it complete.
    status: {
      type: String,
      enum: ["active", "completed"],
      default: "active"
    },

    completedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("LearningPlan", learningPlanSchema);
