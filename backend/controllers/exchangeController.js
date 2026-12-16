
const Exchange = require("../models/Exchange");
const Connection = require("../models/Connection");
const Notification = require("../models/Notification");
const User = require("../models/User");
const Skill = require("../models/Skill");

// CREATE NOTIFICATION
const createNotification = async ({
  recipient,
  sender,
  type,
  message,
  relatedId,
  io
}) => {
  const notification = await Notification.create({
    recipient,
    sender,
    type,
    message,
    relatedId
  });

  if (io) {
    io.to(String(recipient)).emit("newNotification", notification);
  }

  return notification;
};

// SEND EXCHANGE REQUEST WITH BACKEND SKILL VALIDATION
const sendExchangeRequest = async (req, res) => {
  try {
    const { receiverId, teachSkill, learnSkill } = req.body;
    const requesterId = req.user.userId;

    // 1. Basic validation
    if (
      !receiverId ||
      typeof teachSkill !== "string" ||
      typeof learnSkill !== "string" ||
      !teachSkill.trim() ||
      !learnSkill.trim()
    ) {
      return res.status(400).json({
        message: "Please select both registered skills."
      });
    }

    const selectedTeachSkill = teachSkill.trim();
    const selectedLearnSkill = learnSkill.trim();

    // 2. Prevent self exchange
    if (String(requesterId) === String(receiverId)) {
      return res.status(400).json({
        message: "You cannot exchange skills with yourself."
      });
    }

    // 3. Check receiver exists
    const receiverExists = await User.findById(receiverId);

    if (!receiverExists) {
      return res.status(404).json({
        message: "Selected student not found."
      });
    }

    // 4. Check accepted connection
    const connection = await Connection.findOne({
      status: "accepted",
      $or: [
        { sender: requesterId, receiver: receiverId },
        { sender: receiverId, receiver: requesterId }
      ]
    });

    if (!connection) {
      return res.status(403).json({
        message: "You must be connected before sending an exchange request."
      });
    }

    // 5. Verify teach skill belongs to logged-in user
    const validTeachSkill = await Skill.findOne({
      user: requesterId,
      name: {
        $regex: `^${selectedTeachSkill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i"
      }
    });

    if (!validTeachSkill) {
      return res.status(403).json({
        message: "You can teach only skills registered in your profile."
      });
    }

    // 6. Verify learn skill belongs to receiver
    const validLearnSkill = await Skill.findOne({
      user: receiverId,
      name: {
        $regex: `^${selectedLearnSkill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        $options: "i"
      }
    });

    if (!validLearnSkill) {
      return res.status(403).json({
        message: "You can learn only skills registered by the selected student."
      });
    }

    // 7. Prevent duplicate exchange requests
    const existing = await Exchange.findOne({
      requester: requesterId,
      receiver: receiverId,
      teachSkill: validTeachSkill.name,
      learnSkill: validLearnSkill.name,
      status: {
        $in: ["pending", "accepted", "in-progress"]
      }
    });

    if (existing) {
      return res.status(409).json({
        message: "This exchange request already exists."
      });
    }

    // 8. Create exchange
    const exchange = await Exchange.create({
      requester: requesterId,
      receiver: receiverId,
      teachSkill: validTeachSkill.name,
      learnSkill: validLearnSkill.name
    });

    const requester = await User.findById(requesterId);

    // 9. Send notification
    await createNotification({
      recipient: receiverId,
      sender: requesterId,
      type: "exchange_request",
      message: `${requester?.fullName || "Someone"} sent you an exchange request.`,
      relatedId: exchange._id,
      io: req.app.get("io")
    });

    // 10. Return populated exchange
    const savedExchange = await Exchange.findById(exchange._id)
      .populate("requester", "fullName email department")
      .populate("receiver", "fullName email department");

    return res.status(201).json({
      message: "Exchange request sent successfully!",
      exchange: savedExchange
    });

  } catch (error) {
    console.log("Send Exchange Error:", error);

    return res.status(500).json({
      message: "Unable to send exchange request."
    });
  }
};

// GET MY EXCHANGES
const getMyExchanges = async (req, res) => {
  try {
    const userId = req.user.userId;

    const exchanges = await Exchange.find({
      $or: [{ requester: userId }, { receiver: userId }]
    })
      .populate("requester", "fullName email department")
      .populate("receiver", "fullName email department")
      .populate("reviews.reviewer", "fullName")
      .sort({ updatedAt: -1 });

    res.status(200).json({ exchanges });

  } catch (error) {
    console.log("Get Exchanges Error:", error);

    res.status(500).json({
      message: "Unable to fetch exchanges."
    });
  }
};

// ACCEPT OR REJECT REQUEST
const respondToExchange = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["accepted", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Invalid response."
      });
    }

    const exchange = await Exchange.findOne({
      _id: req.params.id,
      receiver: req.user.userId,
      status: "pending"
    });

    if (!exchange) {
      return res.status(404).json({
        message: "Pending exchange request not found."
      });
    }

    exchange.status =
      status === "accepted" ? "in-progress" : "rejected";

    await exchange.save();

    const receiver = await User.findById(req.user.userId);

    await createNotification({
      recipient: exchange.requester,
      sender: req.user.userId,
      type:
        status === "accepted"
          ? "exchange_accepted"
          : "exchange_rejected",
      message:
        status === "accepted"
          ? `${receiver?.fullName || "Someone"} accepted your exchange request.`
          : `${receiver?.fullName || "Someone"} rejected your exchange request.`,
      relatedId: exchange._id,
      io: req.app.get("io")
    });

    res.status(200).json({
      message:
        status === "accepted"
          ? "Exchange accepted! Learning can start."
          : "Exchange request rejected.",
      exchange
    });

  } catch (error) {
    console.log("Respond Exchange Error:", error);

    res.status(500).json({
      message: "Unable to update exchange."
    });
  }
};

// CONFIRM COMPLETION
const confirmCompletion = async (req, res) => {
  try {
    const exchange = await Exchange.findById(req.params.id);

    if (!exchange) {
      return res.status(404).json({
        message: "Exchange not found."
      });
    }

    const userId = String(req.user.userId);

    if (
      userId !== String(exchange.requester) &&
      userId !== String(exchange.receiver)
    ) {
      return res.status(403).json({
        message: "You are not part of this exchange."
      });
    }

    if (exchange.status !== "in-progress") {
      return res.status(400).json({
        message: "This exchange is not in progress."
      });
    }

    if (userId === String(exchange.requester)) {
      exchange.requesterCompleted = true;
    } else {
      exchange.receiverCompleted = true;
    }

    if (
      exchange.requesterCompleted &&
      exchange.receiverCompleted
    ) {
      exchange.status = "completed";
    }

    await exchange.save();

    res.status(200).json({
      message:
        exchange.status === "completed"
          ? "Exchange completed successfully!"
          : "Your completion confirmation is saved. Waiting for the other student.",
      exchange
    });

  } catch (error) {
    console.log("Confirm Completion Error:", error);

    res.status(500).json({
      message: "Unable to confirm completion."
    });
  }
};

// SUBMIT RATING AND FEEDBACK
const submitReview = async (req, res) => {
  try {
    const { rating, feedback } = req.body;
    const userId = String(req.user.userId);

    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      return res.status(400).json({
        message: "Rating must be between 1 and 5."
      });
    }

    if (
      feedback !== undefined &&
      typeof feedback !== "string"
    ) {
      return res.status(400).json({
        message: "Feedback must be text."
      });
    }

    if (feedback && feedback.trim().length > 500) {
      return res.status(400).json({
        message: "Feedback cannot exceed 500 characters."
      });
    }

    const exchange = await Exchange.findById(req.params.id);

    if (!exchange) {
      return res.status(404).json({
        message: "Exchange not found."
      });
    }

    const isParticipant =
      userId === String(exchange.requester) ||
      userId === String(exchange.receiver);

    if (!isParticipant) {
      return res.status(403).json({
        message: "You are not part of this exchange."
      });
    }

    if (exchange.status !== "completed") {
      return res.status(400).json({
        message: "Both students must confirm completion before reviewing."
      });
    }

    const alreadyReviewed = exchange.reviews.some(
      review => String(review.reviewer) === userId
    );

    if (alreadyReviewed) {
      return res.status(409).json({
        message: "You have already submitted feedback for this exchange."
      });
    }

    const review = {
      reviewer: userId,
      rating,
      feedback: feedback?.trim() || ""
    };

    exchange.reviews.push(review);

    await exchange.save();

    const savedExchange = await Exchange.findById(exchange._id)
      .populate("reviews.reviewer", "fullName");

    res.status(201).json({
      message: "Rating and feedback submitted successfully!",
      exchange: savedExchange
    });

  } catch (error) {
    console.log("Submit Review Error:", error);

    res.status(500).json({
      message: "Unable to submit feedback."
    });
  }
};

module.exports = {
  sendExchangeRequest,
  getMyExchanges,
  respondToExchange,
  confirmCompletion,
  submitReview
};
