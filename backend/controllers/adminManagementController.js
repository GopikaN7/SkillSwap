const mongoose = require("mongoose");
const User = require("../models/User");
const Skill = require("../models/Skill");
const Exchange = require("../models/Exchange");
const Connection = require("../models/Connection");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const LearningPlan = require("../models/LearningPlan");
const LearningSession = require("../models/LearningSession");
const Report = require("../models/Report");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const safeRegex = (value = "") =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------------- DASHBOARD STATS ----------------
const getDashboardStats = async (req, res) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [
      totalStudents,
      blockedStudents,
      totalSkills,
      totalExchanges,
      activeExchanges,
      pendingExchanges,
      completedExchanges,
      totalConnections,
      pendingConnections,
      acceptedConnections,
      totalMessages,
      pendingReports,
      resolvedReports,
      recentUsers,
      recentExchanges,
      recentConnections,
      recentReports,
      studentsPerDay,
      exchangeStatusAgg,
      connectionStatusAgg
    ] = await Promise.all([
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: "student", isBlocked: true }),
      Skill.countDocuments(),
      Exchange.countDocuments(),
      Exchange.countDocuments({ status: { $in: ["accepted", "in-progress"] } }),
      Exchange.countDocuments({ status: "pending" }),
      Exchange.countDocuments({ status: "completed" }),
      Connection.countDocuments(),
      Connection.countDocuments({ status: "pending" }),
      Connection.countDocuments({ status: "accepted" }),
      Message.countDocuments(),
      Report.countDocuments({ status: "pending" }),
      Report.countDocuments({ status: "resolved" }),
      User.find({ role: "student" })
        .select("fullName email createdAt isBlocked")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Exchange.find()
        .populate("requester receiver", "fullName")
        .select("requester receiver teachSkill learnSkill status createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Connection.find()
        .populate("sender receiver", "fullName")
        .select("sender receiver status createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Report.find()
        .populate("reporter", "fullName")
        .select("subject type status createdAt reporter")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      User.aggregate([
        { $match: { role: "student", createdAt: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Exchange.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Connection.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
    ]);

    // Build last 7 day labels so chart always has stable points.
    const studentsPerDayMap = new Map(
      studentsPerDay.map((d) => [d._id, d.count])
    );
    const studentsLast7Days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      studentsLast7Days.push({
        date: key,
        label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        count: studentsPerDayMap.get(key) || 0
      });
    }

    const toStatusMap = (arr) =>
      arr.reduce((acc, item) => {
        acc[item._id || "unknown"] = item.count;
        return acc;
      }, {});

    const exchangeStatus = toStatusMap(exchangeStatusAgg);
    const connectionStatus = toStatusMap(connectionStatusAgg);

    const activities = [
      ...recentUsers.map((u) => ({
        id: `user-${u._id}`,
        type: "student",
        text: `${u.fullName || "A student"} joined SkillSwap`,
        createdAt: u.createdAt
      })),
      ...recentExchanges.map((ex) => ({
        id: `exchange-${ex._id}`,
        type: "exchange",
        text: `${ex.requester?.fullName || "Student"} ↔ ${ex.receiver?.fullName || "Student"} (${ex.status})`,
        createdAt: ex.createdAt
      })),
      ...recentConnections.map((c) => ({
        id: `connection-${c._id}`,
        type: "connection",
        text: `Connection ${c.status}: ${c.sender?.fullName || "Student"} → ${c.receiver?.fullName || "Student"}`,
        createdAt: c.createdAt
      })),
      ...recentReports.map((r) => ({
        id: `report-${r._id}`,
        type: "report",
        text: `Report (${r.status}): ${r.subject}`,
        createdAt: r.createdAt
      }))
    ]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 10);

    return res.json({
      stats: {
        totalStudents,
        blockedStudents,
        totalSkills,
        totalExchanges,
        activeExchanges,
        pendingExchanges,
        completedExchanges,
        totalConnections,
        pendingConnections,
        acceptedConnections,
        totalMessages,
        pendingReports,
        resolvedReports
      },
      charts: {
        studentsLast7Days,
        exchangeStatus: [
          { name: "Pending", value: exchangeStatus.pending || 0 },
          { name: "Accepted", value: exchangeStatus.accepted || 0 },
          { name: "In Progress", value: exchangeStatus["in-progress"] || 0 },
          { name: "Completed", value: exchangeStatus.completed || 0 },
          { name: "Rejected", value: exchangeStatus.rejected || 0 }
        ],
        connectionStatus: [
          { name: "Pending", value: connectionStatus.pending || 0 },
          { name: "Accepted", value: connectionStatus.accepted || 0 },
          { name: "Rejected", value: connectionStatus.rejected || 0 }
        ]
      },
      recentActivities: activities
    });
  } catch (error) {
    console.error("Admin Dashboard Stats Error:", error);
    return res.status(500).json({ message: "Unable to load dashboard stats." });
  }
};

// ---------------- STUDENT MANAGEMENT ----------------
const getStudents = async (req, res) => {
  try {
    const search = safeRegex(req.query.search || "").trim();
    const status = req.query.status;

    const query = { role: "student" };

    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } }
      ];
    }

    if (status === "blocked") query.isBlocked = true;
    if (status === "active") query.isBlocked = { $ne: true };

    const students = await User.find(query)
      .select("fullName email department college yearOfStudy bio teachSkills learnSkills isBlocked createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ students });
  } catch (error) {
    console.error("Admin Get Students Error:", error);
    return res.status(500).json({ message: "Unable to fetch students." });
  }
};

const getStudentById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid student ID." });
    }

    const student = await User.findOne({ _id: id, role: "student" })
      .select("-password -resetOTP -resetOTPExpiry -resetOTPAttempts -resetOTPLastSentAt")
      .lean();

    if (!student) {
      return res.status(404).json({ message: "Student not found." });
    }

    const [skillsCount, connectionsCount, exchangesCount] = await Promise.all([
      Skill.countDocuments({ user: id }),
      Connection.countDocuments({
        $or: [{ sender: id }, { receiver: id }],
        status: "accepted"
      }),
      Exchange.countDocuments({
        $or: [{ requester: id }, { receiver: id }]
      })
    ]);

    return res.json({
      student: {
        ...student,
        stats: { skillsCount, connectionsCount, exchangesCount }
      }
    });
  } catch (error) {
    console.error("Admin Get Student Error:", error);
    return res.status(500).json({ message: "Unable to fetch student." });
  }
};

const toggleBlockStudent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid student ID." });
    }

    const student = await User.findOne({ _id: id, role: "student" });

    if (!student) {
      return res.status(404).json({ message: "Student not found." });
    }

    student.isBlocked = !student.isBlocked;
    await student.save();

    return res.json({
      message: student.isBlocked
        ? "Student account blocked."
        : "Student account unblocked.",
      student: {
        id: student._id,
        fullName: student.fullName,
        email: student.email,
        isBlocked: student.isBlocked
      }
    });
  } catch (error) {
    console.error("Admin Block Student Error:", error);
    return res.status(500).json({ message: "Unable to update student status." });
  }
};

const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid student ID." });
    }

    const student = await User.findOne({ _id: id, role: "student" });

    if (!student) {
      return res.status(404).json({ message: "Student not found." });
    }

    // Clean up related data so the database stays consistent.
    // This only runs when an admin explicitly deletes a student.
    const exchanges = await Exchange.find({
      $or: [{ requester: id }, { receiver: id }]
    }).select("_id");
    const exchangeIds = exchanges.map((e) => e._id);

    await Promise.all([
      Skill.deleteMany({ user: id }),
      Connection.deleteMany({ $or: [{ sender: id }, { receiver: id }] }),
      Message.deleteMany({ $or: [{ sender: id }, { receiver: id }] }),
      Notification.deleteMany({ $or: [{ recipient: id }, { sender: id }] }),
      LearningSession.deleteMany({ $or: [{ requester: id }, { receiver: id }] }),
      LearningPlan.deleteMany({
        $or: [{ createdBy: id }, { exchange: { $in: exchangeIds } }]
      }),
      Exchange.deleteMany({ _id: { $in: exchangeIds } }),
      Report.deleteMany({
        $or: [{ reporter: id }, { reportedUser: id }, { conversationWith: id }]
      })
    ]);

    await User.deleteOne({ _id: id });

    return res.json({ message: "Student account deleted successfully." });
  } catch (error) {
    console.error("Admin Delete Student Error:", error);
    return res.status(500).json({ message: "Unable to delete student." });
  }
};

// ---------------- SKILL MANAGEMENT ----------------
const getSkills = async (req, res) => {
  try {
    const search = safeRegex(req.query.search || "").trim();
    const category = safeRegex(req.query.category || "").trim();

    const query = {};
    if (search) query.name = { $regex: search, $options: "i" };
    if (category) query.category = { $regex: category, $options: "i" };

    const skills = await Skill.find(query)
      .populate("user", "fullName email department isBlocked")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ skills });
  } catch (error) {
    console.error("Admin Get Skills Error:", error);
    return res.status(500).json({ message: "Unable to fetch skills." });
  }
};

const deleteSkill = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid skill ID." });
    }

    const skill = await Skill.findByIdAndDelete(id);
    if (!skill) {
      return res.status(404).json({ message: "Skill not found." });
    }

    return res.json({ message: "Skill removed successfully." });
  } catch (error) {
    console.error("Admin Delete Skill Error:", error);
    return res.status(500).json({ message: "Unable to remove skill." });
  }
};

// ---------------- EXCHANGE MANAGEMENT ----------------
const getExchanges = async (req, res) => {
  try {
    const status = (req.query.status || "").trim();
    const search = safeRegex(req.query.search || "").trim();

    const query = {};
    if (status) query.status = status;

    let exchanges = await Exchange.find(query)
      .populate("requester", "fullName email department")
      .populate("receiver", "fullName email department")
      .sort({ createdAt: -1 })
      .lean();

    if (search) {
      const s = search.toLowerCase();
      exchanges = exchanges.filter((ex) => {
        const hay = [
          ex.requester?.fullName,
          ex.requester?.email,
          ex.receiver?.fullName,
          ex.receiver?.email,
          ex.teachSkill,
          ex.learnSkill,
          ex.status
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(s);
      });
    }

    return res.json({ exchanges });
  } catch (error) {
    console.error("Admin Get Exchanges Error:", error);
    return res.status(500).json({ message: "Unable to fetch exchanges." });
  }
};

const deleteExchange = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid exchange ID." });
    }

    const exchange = await Exchange.findById(id);
    if (!exchange) {
      return res.status(404).json({ message: "Exchange not found." });
    }

    // Remove linked learning plans so orphaned plans are not left behind.
    await LearningPlan.deleteMany({ exchange: id });
    await Exchange.deleteOne({ _id: id });

    return res.json({ message: "Exchange removed successfully." });
  } catch (error) {
    console.error("Admin Delete Exchange Error:", error);
    return res.status(500).json({ message: "Unable to remove exchange." });
  }
};

// ---------------- CONNECTION MANAGEMENT ----------------
const getConnections = async (req, res) => {
  try {
    const status = (req.query.status || "").trim();
    const search = safeRegex(req.query.search || "").trim();

    const query = {};
    if (status) query.status = status;

    let connections = await Connection.find(query)
      .populate("sender", "fullName email department")
      .populate("receiver", "fullName email department")
      .sort({ createdAt: -1 })
      .lean();

    if (search) {
      const s = search.toLowerCase();
      connections = connections.filter((c) => {
        const hay = [
          c.sender?.fullName,
          c.sender?.email,
          c.receiver?.fullName,
          c.receiver?.email,
          c.status
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(s);
      });
    }

    return res.json({ connections });
  } catch (error) {
    console.error("Admin Get Connections Error:", error);
    return res.status(500).json({ message: "Unable to fetch connections." });
  }
};

const deleteConnection = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid connection ID." });
    }

    const connection = await Connection.findByIdAndDelete(id);
    if (!connection) {
      return res.status(404).json({ message: "Connection not found." });
    }

    return res.json({ message: "Connection removed successfully." });
  } catch (error) {
    console.error("Admin Delete Connection Error:", error);
    return res.status(500).json({ message: "Unable to remove connection." });
  }
};

// ---------------- CHAT MONITORING ----------------
const getChatStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalMessages, messagesToday, reportedChatReports, recentMessages] =
      await Promise.all([
        Message.countDocuments(),
        Message.countDocuments({ createdAt: { $gte: today } }),
        Report.countDocuments({ type: "chat" }),
        Message.find()
          .populate("sender", "fullName email")
          .populate("receiver", "fullName email")
          .sort({ createdAt: -1 })
          .limit(20)
          .lean()
      ]);

    // Unique conversation pairs (privacy-safe summary: no content)
    const pairAgg = await Message.aggregate([
      {
        $project: {
          pair: {
            $cond: [
              { $lt: ["$sender", "$receiver"] },
              ["$sender", "$receiver"],
              ["$receiver", "$sender"]
            ]
          },
          createdAt: 1
        }
      },
      { $group: { _id: "$pair", messageCount: { $sum: 1 }, lastMessageAt: { $max: "$createdAt" } } },
      { $sort: { lastMessageAt: -1 } },
      { $limit: 15 }
    ]);

    const userIds = [...new Set(pairAgg.flatMap((p) => p._id.map(String)))];
    const users = await User.find({ _id: { $in: userIds } })
      .select("fullName email")
      .lean();
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    const conversations = pairAgg.map((p) => {
      const [a, b] = p._id.map(String);
      return {
        userA: userMap.get(a) || { _id: a, fullName: "Unknown" },
        userB: userMap.get(b) || { _id: b, fullName: "Unknown" },
        messageCount: p.messageCount,
        lastMessageAt: p.lastMessageAt
      };
    });

    const recentActivity = recentMessages.map((m) => ({
      id: m._id,
      sender: m.sender,
      receiver: m.receiver,
      messageType: m.messageType,
      hasAttachment: Boolean(m.fileUrl),
      createdAt: m.createdAt,
      // Content intentionally omitted in summary for privacy.
      preview:
        m.messageType === "text"
          ? "[text message]"
          : `[${m.messageType} attachment]`
    }));

    return res.json({
      stats: {
        totalMessages,
        messagesToday,
        reportedChatReports,
        totalConversations: conversations.length
      },
      conversations,
      recentActivity
    });
  } catch (error) {
    console.error("Admin Chat Stats Error:", error);
    return res.status(500).json({ message: "Unable to load chat stats." });
  }
};

// View a specific conversation only for investigation (admin-protected).
const getConversationMessages = async (req, res) => {
  try {
    const { userA, userB } = req.params;
    const limit = Math.min(Number(req.query.limit) || 100, 300);

    if (!isValidId(userA) || !isValidId(userB)) {
      return res.status(400).json({ message: "Invalid user IDs." });
    }

    const messages = await Message.find({
      $or: [
        { sender: userA, receiver: userB },
        { sender: userB, receiver: userA }
      ]
    })
      .populate("sender", "fullName email")
      .populate("receiver", "fullName email")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return res.json({ messages: messages.reverse() });
  } catch (error) {
    console.error("Admin Conversation Messages Error:", error);
    return res.status(500).json({ message: "Unable to load conversation." });
  }
};

// ---------------- REPORTS / COMPLAINTS ----------------
const getReports = async (req, res) => {
  try {
    const status = (req.query.status || "").trim();
    const type = (req.query.type || "").trim();
    const search = safeRegex(req.query.search || "").trim();

    const query = {};
    if (status) query.status = status;
    if (type) query.type = type;

    let reports = await Report.find(query)
      .populate("reporter", "fullName email")
      .populate("reportedUser", "fullName email")
      .populate("conversationWith", "fullName email")
      .sort({ createdAt: -1 })
      .lean();

    if (search) {
      const s = search.toLowerCase();
      reports = reports.filter((r) => {
        const hay = [
          r.subject,
          r.description,
          r.status,
          r.type,
          r.reporter?.fullName,
          r.reporter?.email,
          r.reportedUser?.fullName
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(s);
      });
    }

    return res.json({ reports });
  } catch (error) {
    console.error("Admin Get Reports Error:", error);
    return res.status(500).json({ message: "Unable to fetch reports." });
  }
};

const updateReportStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNote } = req.body || {};

    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid report ID." });
    }

    const allowed = ["pending", "reviewed", "resolved"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: "Invalid report status." });
    }

    const update = {
      status,
      adminNote: typeof adminNote === "string" ? adminNote.trim().slice(0, 1000) : undefined,
      resolvedAt: status === "resolved" ? new Date() : null
    };

    // Avoid overwriting adminNote when not provided
    if (update.adminNote === undefined) delete update.adminNote;

    const report = await Report.findByIdAndUpdate(id, update, { new: true })
      .populate("reporter", "fullName email")
      .populate("reportedUser", "fullName email")
      .populate("conversationWith", "fullName email");

    if (!report) {
      return res.status(404).json({ message: "Report not found." });
    }

    return res.json({ message: "Report updated successfully.", report });
  } catch (error) {
    console.error("Admin Update Report Error:", error);
    return res.status(500).json({ message: "Unable to update report." });
  }
};

// ---------------- FEEDBACK MANAGEMENT ----------------
const getFeedback = async (req, res) => {
  try {
    const search = safeRegex(req.query.search || "").trim();

    const exchanges = await Exchange.find({ "reviews.0": { $exists: true } })
      .populate("requester", "fullName email")
      .populate("receiver", "fullName email")
      .populate("reviews.reviewer", "fullName email")
      .select("requester receiver teachSkill learnSkill status reviews createdAt")
      .sort({ updatedAt: -1 })
      .lean();

    let feedbackItems = [];
    for (const ex of exchanges) {
      for (const review of ex.reviews || []) {
        feedbackItems.push({
          id: `${ex._id}-${review._id}`,
          exchangeId: ex._id,
          reviewer: review.reviewer,
          rating: review.rating,
          feedback: review.feedback || "",
          createdAt: review.createdAt,
          exchange: {
            requester: ex.requester,
            receiver: ex.receiver,
            teachSkill: ex.teachSkill,
            learnSkill: ex.learnSkill,
            status: ex.status
          }
        });
      }
    }

    if (search) {
      const s = search.toLowerCase();
      feedbackItems = feedbackItems.filter((f) => {
        const hay = [
          f.reviewer?.fullName,
          f.reviewer?.email,
          f.feedback,
          f.exchange?.teachSkill,
          f.exchange?.learnSkill,
          f.exchange?.requester?.fullName,
          f.exchange?.receiver?.fullName
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(s);
      });
    }

    // Sort newest first
    feedbackItems.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const total = feedbackItems.length;
    const averageRating = total
      ? Number(
          (
            feedbackItems.reduce((sum, f) => sum + (Number(f.rating) || 0), 0) /
            total
          ).toFixed(2)
        )
      : 0;

    const distribution = [1, 2, 3, 4, 5].map((star) => ({
      star,
      count: feedbackItems.filter((f) => Number(f.rating) === star).length
    }));

    return res.json({
      summary: { total, averageRating, distribution },
      feedback: feedbackItems
    });
  } catch (error) {
    console.error("Admin Get Feedback Error:", error);
    return res.status(500).json({ message: "Unable to fetch feedback." });
  }
};

module.exports = {
  getDashboardStats,
  getStudents,
  getStudentById,
  toggleBlockStudent,
  deleteStudent,
  getSkills,
  deleteSkill,
  getExchanges,
  deleteExchange,
  getConnections,
  deleteConnection,
  getChatStats,
  getConversationMessages,
  getReports,
  updateReportStatus,
  getFeedback
};
