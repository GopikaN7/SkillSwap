
const express = require("express");
const router = express.Router();

const {
    sendMessage,
    getMessages,
    getUnreadCounts
} = require("../controllers/messageController");

const verifyToken = require("../middleware/verifyToken");
const upload = require("../middleware/upload");

// Get unread counts
router.get("/unread/counts", verifyToken, getUnreadCounts);

// Send text, image or file
router.post(
    "/:userId",
    verifyToken,
    upload.single("file"),
    sendMessage
);

// Get messages
router.get("/:userId", verifyToken, getMessages);

module.exports = router;
