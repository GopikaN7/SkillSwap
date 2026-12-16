
const Message = require("../models/Message");
const Connection = require("../models/Connection");
const Notification = require("../models/Notification");
const User = require("../models/User");
const LearningPlan = require("../models/LearningPlan");
const mongoose = require("mongoose");

// CHECK ACCEPTED CONNECTION
const checkAcceptedConnection = async (userId, otherUserId) => {
    return Connection.findOne({
        status: "accepted",
        $or: [
            { sender: userId, receiver: otherUserId },
            { sender: otherUserId, receiver: userId }
        ]
    });
};

// A plan chat is valid only when both chat users are the two participants
// of the exchange that owns the plan.
const checkPlanAccess = async (planId, userId, otherUserId) => {
    if (!planId) return { plan: null };

    if (!mongoose.Types.ObjectId.isValid(planId)) {
        return {
            errorStatus: 400,
            errorMessage: "Invalid learning plan ID."
        };
    }

    const plan = await LearningPlan.findById(planId)
        .populate("exchange", "requester receiver");

    if (!plan) {
        return {
            errorStatus: 404,
            errorMessage: "Learning plan not found."
        };
    }

    const exchange = plan.exchange;

    if (!exchange) {
        return {
            errorStatus: 403,
            errorMessage: "This learning plan is no longer available."
        };
    }

    const participants = [
        String(exchange.requester?._id || exchange.requester || ""),
        String(exchange.receiver?._id || exchange.receiver || "")
    ];

    const bothUsersBelong =
        participants.includes(String(userId)) &&
        participants.includes(String(otherUserId));

    if (!bothUsersBelong) {
        return {
            errorStatus: 403,
            errorMessage: "This chat does not belong to that learning plan."
        };
    }

    return { plan };
};

// SEND MESSAGE
const sendMessage = async (req, res) => {
    try {
        const senderId = req.user.id;
        const receiverId = req.params.userId;
        const messageText = req.body?.message || "";
        const planId = req.body?.planId || "";
        const uploadedFile = req.file;

        if (!mongoose.Types.ObjectId.isValid(receiverId)) {
            return res.status(400).json({
                message: "Invalid receiver ID."
            });
        }

        if (!messageText.trim() && !uploadedFile) {
            return res.status(400).json({
                message: "Please enter a message or select a file."
            });
        }

        if (String(senderId) === String(receiverId)) {
            return res.status(400).json({
                message: "You cannot message yourself."
            });
        }

        const receiver = await User.findById(receiverId);

        if (!receiver) {
            return res.status(404).json({
                message: "Receiver not found."
            });
        }

        const accepted = await checkAcceptedConnection(
            senderId,
            receiverId
        );

        if (!accepted) {
            return res.status(403).json({
                message: "Chat is available only for accepted connections."
            });
        }

        const planAccess = await checkPlanAccess(
            planId,
            senderId,
            receiverId
        );

        if (planAccess.errorStatus) {
            return res.status(planAccess.errorStatus).json({
                message: planAccess.errorMessage
            });
        }

        let messageType = "text";
        let fileUrl = "";
        let fileName = "";
        let fileType = "";
        let fileSize = 0;

        if (uploadedFile) {
            messageType = uploadedFile.mimetype.startsWith("image/")
                ? "image"
                : "file";

            fileUrl = `/uploads/${uploadedFile.filename}`;
            fileName = uploadedFile.originalname;
            fileType = uploadedFile.mimetype;
            fileSize = uploadedFile.size;
        }

        const newMessage = await Message.create({
            sender: senderId,
            receiver: receiverId,
            plan: planAccess.plan?._id || null,
            message: messageText.trim(),
            messageType,
            fileUrl,
            fileName,
            fileType,
            fileSize,
            isRead: false
        });

        const chat = await Message.findById(newMessage._id)
            .populate("sender", "fullName")
            .populate("receiver", "fullName");

        // CREATE NOTIFICATION
        try {
            const sender = await User.findById(senderId)
                .select("fullName");

            const notification = await Notification.create({
                recipient: receiverId,
                sender: senderId,
                type: "new_message",
                message: `${sender?.fullName || "Someone"} sent you a new message.`,
                relatedId: newMessage._id
            });

            const io = req.app.get("io");

            if (io) {
                io.to(String(receiverId)).emit(
                    "newNotification",
                    notification
                );
            }
        } catch (notificationError) {
            console.error("Chat Notification Error:", notificationError);
        }

        // SEND REAL-TIME MESSAGE
        const io = req.app.get("io");

        if (io) {
            io.to(String(receiverId)).emit("receiveMessage", chat);
        }

        return res.status(201).json({
            message: "Message sent successfully!",
            chat
        });

    } catch (error) {
        console.error("Send message error:", error);

        return res.status(500).json({
            message: "Message sending failed."
        });
    }
};

// GET MESSAGES AND MARK AS READ
const getMessages = async (req, res) => {
    try {
        const userId = req.user.id;
        const otherUserId = req.params.userId;

        if (!mongoose.Types.ObjectId.isValid(otherUserId)) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        const accepted = await checkAcceptedConnection(
            userId,
            otherUserId
        );

        if (!accepted) {
            return res.status(403).json({
                message: "Chat is available only for accepted connections."
            });
        }

        const planId = req.query.planId || "";
        const planAccess = await checkPlanAccess(
            planId,
            userId,
            otherUserId
        );

        if (planAccess.errorStatus) {
            return res.status(planAccess.errorStatus).json({
                message: planAccess.errorMessage
            });
        }

        const planFilter = planAccess.plan
            ? { plan: planAccess.plan._id }
            : { plan: null };

        const updateResult = await Message.updateMany(
            {
                ...planFilter,
                sender: otherUserId,
                receiver: userId,
                isRead: { $ne: true }
            },
            {
                $set: { isRead: true }
            }
        );

        await Notification.updateMany(
            {
                recipient: userId,
                sender: otherUserId,
                type: "new_message",
                isRead: false
            },
            {
                $set: { isRead: true }
            }
        );

        const messages = await Message.find({
            ...planFilter,
            $or: [
                { sender: userId, receiver: otherUserId },
                { sender: otherUserId, receiver: userId }
            ]
        })
            .sort({ createdAt: 1 })
            .populate("sender", "fullName")
            .populate("receiver", "fullName");

        const io = req.app.get("io");

        if (io && updateResult.modifiedCount > 0) {
            io.to(String(otherUserId)).emit("messagesRead", {
                readerId: String(userId)
            });
        }

        return res.status(200).json({ messages });

    } catch (error) {
        console.error("Get messages error:", error);

        return res.status(500).json({
            message: "Unable to load messages."
        });
    }
};

// GET UNREAD MESSAGE COUNTS
const getUnreadCounts = async (req, res) => {
    try {
        const userId = req.user.id;

        const unreadCounts = await Message.aggregate([
            {
                $match: {
                    receiver: new mongoose.Types.ObjectId(userId),
                    isRead: { $ne: true }
                }
            },
            {
                $group: {
                    _id: "$sender",
                    count: { $sum: 1 }
                }
            }
        ]);

        const totalUnread = unreadCounts.reduce(
            (total, item) => total + item.count,
            0
        );

        return res.status(200).json({
            unreadCounts: unreadCounts.map((item) => ({
                senderId: String(item._id),
                count: item.count
            })),
            totalUnread
        });

    } catch (error) {
        console.error("Unread counts error:", error);

        return res.status(500).json({
            message: "Unable to fetch unread counts."
        });
    }
};

module.exports = {
    sendMessage,
    getMessages,
    getUnreadCounts
};
