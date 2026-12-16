const express = require("express");
const router = express.Router();

const verifyAdmin = require("../middleware/verifyAdmin");
const { createRateLimiter } = require("../middleware/rateLimiter");
const { adminLogin, getAdminProfile } = require("../controllers/adminController");
const {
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
} = require("../controllers/adminManagementController");

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Basic rate limit for admin login attempts.
const adminLoginLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES,
  max: 20,
  message: "Too many admin login attempts. Please try again later.",
  keyGenerator: (req) => {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    return `admin-login:${req.ip || "unknown"}:${email}`;
  }
});

// ---------- AUTH ----------
router.post("/login", adminLoginLimiter, adminLogin);
router.get("/me", verifyAdmin, getAdminProfile);

// ---------- DASHBOARD ----------
router.get("/stats", verifyAdmin, getDashboardStats);

// ---------- STUDENTS ----------
router.get("/students", verifyAdmin, getStudents);
router.get("/students/:id", verifyAdmin, getStudentById);
router.patch("/students/:id/block", verifyAdmin, toggleBlockStudent);
router.delete("/students/:id", verifyAdmin, deleteStudent);

// ---------- SKILLS ----------
router.get("/skills", verifyAdmin, getSkills);
router.delete("/skills/:id", verifyAdmin, deleteSkill);

// ---------- EXCHANGES ----------
router.get("/exchanges", verifyAdmin, getExchanges);
router.delete("/exchanges/:id", verifyAdmin, deleteExchange);

// ---------- CONNECTIONS ----------
router.get("/connections", verifyAdmin, getConnections);
router.delete("/connections/:id", verifyAdmin, deleteConnection);

// ---------- CHAT MONITORING ----------
router.get("/chats/stats", verifyAdmin, getChatStats);
router.get("/chats/conversation/:userA/:userB", verifyAdmin, getConversationMessages);

// ---------- REPORTS / COMPLAINTS ----------
router.get("/reports", verifyAdmin, getReports);
router.patch("/reports/:id", verifyAdmin, updateReportStatus);

// ---------- FEEDBACK ----------
router.get("/feedback", verifyAdmin, getFeedback);

module.exports = router;
