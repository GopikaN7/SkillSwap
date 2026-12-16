const Report = require("../models/Report");
const User = require("../models/User");

// Student creates a report/complaint.
const createReport = async (req, res) => {
  try {
    const reporter = req.user.id || req.user.userId;
    const { reportedUser, conversationWith, type, subject, description } = req.body || {};

    if (!subject || !String(subject).trim()) {
      return res.status(400).json({ message: "Subject is required." });
    }
    if (!description || !String(description).trim()) {
      return res.status(400).json({ message: "Description is required." });
    }

    const allowedTypes = ["user", "chat", "exchange", "skill", "other"];
    const safeType = allowedTypes.includes(type) ? type : "other";

    // Optional referenced users must exist if provided.
    let reportedUserId = null;
    let conversationWithId = null;

    if (reportedUser) {
      const u = await User.findById(reportedUser).select("_id");
      if (!u) return res.status(404).json({ message: "Reported user not found." });
      reportedUserId = u._id;
    }
    if (conversationWith) {
      const u = await User.findById(conversationWith).select("_id");
      if (!u) return res.status(404).json({ message: "Conversation user not found." });
      conversationWithId = u._id;
    }

    const report = await Report.create({
      reporter,
      reportedUser: reportedUserId,
      conversationWith: conversationWithId,
      type: safeType,
      subject: String(subject).trim().slice(0, 120),
      description: String(description).trim().slice(0, 2000)
    });

    return res.status(201).json({
      message: "Report submitted successfully.",
      report
    });
  } catch (error) {
    console.error("Create Report Error:", error);
    return res.status(500).json({ message: "Unable to submit report." });
  }
};

const getMyReports = async (req, res) => {
  try {
    const reporter = req.user.id || req.user.userId;
    const reports = await Report.find({ reporter })
      .select("type subject description status adminNote createdAt resolvedAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ reports });
  } catch (error) {
    console.error("Get My Reports Error:", error);
    return res.status(500).json({ message: "Unable to fetch reports." });
  }
};

module.exports = { createReport, getMyReports };
