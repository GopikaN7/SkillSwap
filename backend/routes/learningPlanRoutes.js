
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/verifyToken");

const {
  createLearningPlan,
  getLearningPlans,
  getLearningPlan,
  updateTopic,
  markPlanComplete
} = require("../controllers/learningPlanController");

router.post("/", verifyToken, createLearningPlan);

router.get("/", verifyToken, getLearningPlans);

router.get("/:planId", verifyToken, getLearningPlan);

router.put("/:planId/topics/:topicId", verifyToken, updateTopic);

router.put("/:planId/complete", verifyToken, markPlanComplete);

module.exports = router;
