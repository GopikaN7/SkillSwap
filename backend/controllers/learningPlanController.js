
const LearningPlan = require("../models/LearningPlan");
const Exchange = require("../models/Exchange");

// Exchanges that are accepted/active can own learning plans.
const ACTIVE_EXCHANGE_STATUSES = ["accepted", "in-progress"];

const populatePlan = (query) =>
  query
    .populate("createdBy", "fullName")
    .populate({
      path: "exchange",
      populate: [
        {
          path: "requester",
          select: "fullName email department"
        },
        {
          path: "receiver",
          select: "fullName email department"
        }
      ]
    });

const isParticipant = (exchange, userId) =>
  Boolean(exchange) &&
  (String(exchange.requester?._id || exchange.requester) === String(userId) ||
    String(exchange.receiver?._id || exchange.receiver) === String(userId));

const isActiveExchange = (exchange) =>
  Boolean(exchange) &&
  ACTIVE_EXCHANGE_STATUSES.includes(exchange.status);

// CREATE LEARNING PLAN
const createLearningPlan = async (req, res) => {
  try {
    const {
      exchangeId,
      title,
      topics,
      sessionDate,
      sessionTime,
      sessionNote
    } = req.body;
    const userId = req.user.userId;

    if (!exchangeId || !title?.trim() || !Array.isArray(topics) || topics.length === 0) {
      return res.status(400).json({
        message: "Please provide exchange, title and topics."
      });
    }

    const exchange = await Exchange.findById(exchangeId);

    if (!exchange) {
      return res.status(404).json({
        message: "Exchange not found."
      });
    }

    if (!isParticipant(exchange, userId)) {
      return res.status(403).json({
        message: "You are not part of this exchange."
      });
    }

    if (!isActiveExchange(exchange)) {
      return res.status(400).json({
        message: "Learning plans can only be created for active exchanges."
      });
    }

    const cleanTopics = topics
      .filter(topic => typeof topic === "string" && topic.trim())
      .map(topic => ({ name: topic.trim() }));

    if (cleanTopics.length === 0) {
      return res.status(400).json({
        message: "Please add at least one valid topic."
      });
    }

    const cleanSessionDate =
      typeof sessionDate === "string" ? sessionDate.trim() : "";
    const cleanSessionTime =
      typeof sessionTime === "string" ? sessionTime.trim() : "";
    const cleanSessionNote =
      typeof sessionNote === "string" ? sessionNote.trim() : "";

    if (
      (cleanSessionDate && !cleanSessionTime) ||
      (!cleanSessionDate && cleanSessionTime)
    ) {
      return res.status(400).json({
        message: "Please provide both session date and session time."
      });
    }

    const existingPlan = await LearningPlan.findOne({
      exchange: exchangeId
    });

    if (existingPlan) {
      return res.status(409).json({
        message: "A learning plan already exists for this exchange."
      });
    }

    const plan = await LearningPlan.create({
      exchange: exchangeId,
      createdBy: userId,
      title: title.trim(),
      topics: cleanTopics,
      sessionDate: cleanSessionDate,
      sessionTime: cleanSessionTime,
      sessionNote: cleanSessionNote
    });

    const savedPlan = await populatePlan(
      LearningPlan.findById(plan._id)
    );

    res.status(201).json({
      message: "Learning plan created successfully!",
      plan: savedPlan
    });

  } catch (error) {
    console.log("Create Learning Plan Error:", error);
    res.status(500).json({
      message: "Unable to create learning plan."
    });
  }
};

// GET LEARNING PLANS FOR ACCEPTED/ACTIVE EXCHANGES ONLY
const getLearningPlans = async (req, res) => {
  try {
    const userId = req.user.userId;

    const exchanges = await Exchange.find({
      status: { $in: ACTIVE_EXCHANGE_STATUSES },
      $or: [
        { requester: userId },
        { receiver: userId }
      ]
    }).select("_id");

    const exchangeIds = exchanges.map(exchange => exchange._id);

    const plans = await populatePlan(
      LearningPlan.find({
        exchange: { $in: exchangeIds }
      })
    ).sort({ createdAt: -1 });

    res.status(200).json({ plans });

  } catch (error) {
    console.log("Get Learning Plans Error:", error);
    res.status(500).json({
      message: "Unable to fetch learning plans."
    });
  }
};

// GET ONE LEARNING PLAN (used by the plan chat context)
const getLearningPlan = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { planId } = req.params;

    const plan = await populatePlan(
      LearningPlan.findById(planId)
    );

    if (!plan) {
      return res.status(404).json({
        message: "Learning plan not found."
      });
    }

    if (!isParticipant(plan.exchange, userId)) {
      return res.status(403).json({
        message: "You are not allowed to view this plan."
      });
    }

    res.status(200).json({ plan });

  } catch (error) {
    console.log("Get Learning Plan Error:", error);
    res.status(500).json({
      message: "Unable to fetch learning plan."
    });
  }
};

// UPDATE TOPIC COMPLETION
const updateTopic = async (req, res) => {
  try {
    const { completed } = req.body;
    const { planId, topicId } = req.params;
    const userId = req.user.userId;

    if (typeof completed !== "boolean") {
      return res.status(400).json({
        message: "Please provide a valid completion status."
      });
    }

    const plan = await LearningPlan.findById(planId);

    if (!plan) {
      return res.status(404).json({
        message: "Learning plan not found."
      });
    }

    const exchange = await Exchange.findById(plan.exchange);

    if (!isParticipant(exchange, userId)) {
      return res.status(403).json({
        message: "You are not allowed to update this plan."
      });
    }

    if (!isActiveExchange(exchange)) {
      return res.status(400).json({
        message: "This exchange is not active."
      });
    }

    const topic = plan.topics.id(topicId);

    if (!topic) {
      return res.status(404).json({
        message: "Topic not found."
      });
    }

    topic.completed = completed;
    await plan.save();

    const savedPlan = await populatePlan(
      LearningPlan.findById(plan._id)
    );

    res.status(200).json({
      message: "Topic updated successfully!",
      plan: savedPlan
    });

  } catch (error) {
    console.log("Update Topic Error:", error);
    res.status(500).json({
      message: "Unable to update topic."
    });
  }
};

// MARK PLAN COMPLETE OR REOPEN IT
const markPlanComplete = async (req, res) => {
  try {
    const { planId } = req.params;
    const { completed } = req.body;
    const userId = req.user.userId;

    if (typeof completed !== "boolean") {
      return res.status(400).json({
        message: "Please provide a valid plan status."
      });
    }

    const plan = await LearningPlan.findById(planId);

    if (!plan) {
      return res.status(404).json({
        message: "Learning plan not found."
      });
    }

    const exchange = await Exchange.findById(plan.exchange);

    if (!isParticipant(exchange, userId)) {
      return res.status(403).json({
        message: "You are not allowed to update this plan."
      });
    }

    if (!isActiveExchange(exchange)) {
      return res.status(400).json({
        message: "This exchange is not active."
      });
    }

    if (
      completed &&
      plan.topics.some(topic => !topic.completed)
    ) {
      return res.status(400).json({
        message: "Complete every topic before marking the plan complete."
      });
    }

    plan.status = completed ? "completed" : "active";
    plan.completedAt = completed ? new Date() : null;

    await plan.save();

    const savedPlan = await populatePlan(
      LearningPlan.findById(plan._id)
    );

    res.status(200).json({
      message: completed
        ? "Learning plan marked as complete!"
        : "Learning plan reopened.",
      plan: savedPlan
    });

  } catch (error) {
    console.log("Mark Plan Complete Error:", error);
    res.status(500).json({
      message: "Unable to update learning plan."
    });
  }
};

module.exports = {
  createLearningPlan,
  getLearningPlans,
  getLearningPlan,
  updateTopic,
  markPlanComplete
};
