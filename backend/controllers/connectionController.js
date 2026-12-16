
const Connection = require("../models/Connection");
const User = require("../models/User");
const Notification = require("../models/Notification");

// SEND CONNECTION REQUEST
const sendRequest = async (req, res) => {
  try {
    const { receiverId } = req.body;
    const senderId = req.user.id;

    if (!receiverId) {
      return res.status(400).json({
        message: "Receiver ID is required."
      });
    }

    if (String(senderId) === String(receiverId)) {
      return res.status(400).json({
        message: "You cannot send a request to yourself."
      });
    }

    const receiver = await User.findById(receiverId);

    if (!receiver) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    const existingConnection = await Connection.findOne({
      $or: [
        { sender: senderId, receiver: receiverId },
        { sender: receiverId, receiver: senderId }
      ],
      status: { $in: ["pending", "accepted"] }
    });

    if (existingConnection) {
      if (existingConnection.status === "accepted") {
        return res.status(409).json({
          message: "Already connected."
        });
      }

      if (String(existingConnection.sender) === String(senderId)) {
        return res.status(409).json({
          message: "You have already sent a request."
        });
      }

      return res.status(409).json({
        message: "This person has already sent you a request."
      });
    }

    const request = await Connection.create({
      sender: senderId,
      receiver: receiverId,
      status: "pending"
    });

    const sender = await User.findById(senderId);

    const notification = await Notification.create({
      recipient: receiverId,
      sender: senderId,
      type: "connection_request",
      message: `${sender?.fullName || "Someone"} sent you a connection request.`,
      relatedId: request._id
    });

    const io = req.app.get("io");

    if (io) {
      io.to(String(receiverId)).emit(
        "newNotification",
        notification
      );
    }

    return res.status(201).json({
      message: "Connection request sent successfully!",
      request
    });

  } catch (error) {
    console.log("Send Request Error:", error);

    return res.status(500).json({
      message: "Unable to send connection request."
    });
  }
};


// GET RECEIVED PENDING REQUESTS
const getReceivedRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const requests = await Connection.find({
      receiver: userId,
      status: "pending"
    })
      .populate(
        "sender",
        "fullName email department bio teachSkills learnSkills"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({ requests });

  } catch (error) {
    console.log("Received Requests Error:", error);

    return res.status(500).json({
      message: "Unable to fetch requests."
    });
  }
};


// ACCEPT OR REJECT REQUEST
const updateRequest = async (req, res) => {
  try {
    const { status } = req.body;
    const userId = req.user.id;

    if (!["accepted", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Invalid request status."
      });
    }

    const request = await Connection.findOne({
      _id: req.params.id,
      receiver: userId,
      status: "pending"
    });

    if (!request) {
      return res.status(404).json({
        message: "Pending request not found."
      });
    }

    request.status = status;
    await request.save();

    const receiver = await User.findById(userId);

    const notification = await Notification.create({
      recipient: request.sender,
      sender: userId,
      type: status === "accepted"
        ? "connection_accepted"
        : "connection_rejected",
      message: status === "accepted"
        ? `${receiver?.fullName || "Someone"} accepted your connection request.`
        : `${receiver?.fullName || "Someone"} rejected your connection request.`,
      relatedId: request._id
    });

    const io = req.app.get("io");

    if (io) {
      io.to(String(request.sender)).emit(
        "newNotification",
        notification
      );
    }

    return res.status(200).json({
      message: `Request ${status} successfully!`,
      request
    });

  } catch (error) {
    console.log("Update Request Error:", error);

    return res.status(500).json({
      message: "Unable to update request."
    });
  }
};


// GET ACCEPTED CONNECTIONS
const getAcceptedConnections = async (req, res) => {
  try {
    const userId = req.user.id;

    const connections = await Connection.find({
      status: "accepted",
      $or: [
        { sender: userId },
        { receiver: userId }
      ]
    })
      .populate(
        "sender",
        "fullName email department bio teachSkills learnSkills"
      )
      .populate(
        "receiver",
        "fullName email department bio teachSkills learnSkills"
      )
      .sort({ updatedAt: -1 });

    const acceptedConnections = connections
      .filter(
        (connection) =>
          connection.sender && connection.receiver
      )
      .map((connection) => {
        const person =
          String(connection.sender._id) === String(userId)
            ? connection.receiver
            : connection.sender;

        return {
          _id: connection._id,
          person,
          connectedAt: connection.updatedAt
        };
      });

    return res.status(200).json({
      connections: acceptedConnections
    });

  } catch (error) {
    console.log("Accepted Connections Error:", error);

    return res.status(500).json({
      message: "Unable to fetch accepted connections."
    });
  }
};


// DELETE ACCEPTED CONNECTION
const deleteConnection = async (req, res) => {
  try {
    const userId = req.user.id;
    const connectionId = req.params.id;

    const connection = await Connection.findOneAndDelete({
      _id: connectionId,
      status: "accepted",
      $or: [
        { sender: userId },
        { receiver: userId }
      ]
    });

    if (!connection) {
      return res.status(404).json({
        message: "Accepted connection not found."
      });
    }

    return res.status(200).json({
      message: "Connection deleted successfully!"
    });

  } catch (error) {
    console.log("Delete Connection Error:", error);

    return res.status(500).json({
      message: "Unable to delete connection."
    });
  }
};


module.exports = {
  sendRequest,
  getReceivedRequests,
  updateRequest,
  getAcceptedConnections,
  deleteConnection
};
