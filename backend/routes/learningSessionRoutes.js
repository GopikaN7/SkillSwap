
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/verifyToken");

const {
    createSession,
    getSessions,
    respondSession
} = require("../controllers/learningSessionController");

router.post("/with/:userId", verifyToken, createSession);

router.get("/with/:userId", verifyToken, getSessions);

router.patch("/:sessionId/respond", verifyToken, respondSession);

module.exports = router;
