
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/verifyToken");

const {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead
} = require("../controllers/notificationController");

// Get all notifications
router.get("/", verifyToken, getNotifications);

// Get unread count
router.get("/unread-count", verifyToken, getUnreadCount);

// Mark all as read
router.put("/read-all", verifyToken, markAllAsRead);

// Mark one notification as read
router.put("/:id/read", verifyToken, markAsRead);

module.exports = router;
