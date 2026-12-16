
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/verifyToken");

const {
  sendExchangeRequest,
  getMyExchanges,
  respondToExchange,
  confirmCompletion,
  submitReview
} = require("../controllers/exchangeController");

// Send exchange request
router.post("/", verifyToken, sendExchangeRequest);

// Get my exchanges
router.get("/", verifyToken, getMyExchanges);

// Accept or reject exchange
router.put("/:id/respond", verifyToken, respondToExchange);

// Confirm learning completion
router.put("/:id/complete", verifyToken, confirmCompletion);

// Submit rating and feedback
router.post("/:id/review", verifyToken, submitReview);

module.exports = router;
