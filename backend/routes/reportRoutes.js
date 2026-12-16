const express = require("express");
const router = express.Router();
const verifyToken = require("../middleware/verifyToken");
const {
  createReport,
  getMyReports
} = require("../controllers/reportController");

// Students can submit a report/complaint (and view their own).
router.post("/", verifyToken, createReport);
router.get("/my", verifyToken, getMyReports);

module.exports = router;
