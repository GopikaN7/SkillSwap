
const mongoose = require("mongoose");
const LearningSession = require("../models/LearningSession");
const Connection = require("../models/Connection");

const checkConnection = async (userId, otherUserId) => {
    return Connection.findOne({
        status: "accepted",
        $or: [
            { sender: userId, receiver: otherUserId },
            { sender: otherUserId, receiver: userId }
        ]
    });
};

// SEND SESSION REQUEST
const createSession = async (req, res) => {
    try {
        const requesterId = req.user.userId;
        const receiverId = req.params.userId;

        const {
            sessionType,
            sessionDate,
            sessionTime,
            duration,
            sessionNote
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(receiverId)) {
            return res.status(400).json({ message: "Invalid user ID." });
        }

        if (String(requesterId) === String(receiverId)) {
            return res.status(400).json({
                message: "You cannot request a session with yourself."
            });
        }

        if (!["online", "in_person"].includes(sessionType)) {
            return res.status(400).json({
                message: "Invalid session type."
            });
        }

        if (!sessionDate || !sessionTime) {
            return res.status(400).json({
                message: "Date and time are required."
            });
        }

        if (new Date(`${sessionDate}T${sessionTime}`) <= new Date()) {
            return res.status(400).json({
                message: "Please select a future date and time."
            });
        }

        if (![30, 60, 90, 120].includes(Number(duration))) {
            return res.status(400).json({
                message: "Invalid session duration."
            });
        }

        if (sessionType === "in_person" && !sessionNote?.trim()) {
            return res.status(400).json({
                message: "A supervised public meeting place is required."
            });
        }

        const connection = await checkConnection(
            requesterId,
            receiverId
        );

        if (!connection) {
            return res.status(403).json({
                message: "Only accepted connections can request sessions."
            });
        }

        const session = await LearningSession.create({
            requester: requesterId,
            receiver: receiverId,
            sessionType,
            sessionDate,
            sessionTime,
            duration: Number(duration),
            sessionNote: sessionNote || ""
        });

        const populatedSession = await LearningSession.findById(session._id)
            .populate("requester", "fullName")
            .populate("receiver", "fullName");

        const io = req.app.get("io");

        if (io) {
            io.to(String(receiverId)).emit(
                "newLearningSession",
                populatedSession
            );
        }

        return res.status(201).json({
            message: "Session request sent successfully!",
            session: populatedSession
        });

    } catch (error) {
        console.error("Create session error:", error);

        return res.status(500).json({
            message: error.message || "Unable to create session."
        });
    }
};


// GET SESSION REQUESTS BETWEEN TWO USERS
const getSessions = async (req, res) => {
    try {
        const currentUserId = req.user.userId;
        const otherUserId = req.params.userId;

        if (!mongoose.Types.ObjectId.isValid(otherUserId)) {
            return res.status(400).json({ message: "Invalid user ID." });
        }

        const connection = await checkConnection(
            currentUserId,
            otherUserId
        );

        if (!connection) {
            return res.status(403).json({
                message: "Accepted connection required."
            });
        }

        const sessions = await LearningSession.find({
            $or: [
                {
                    requester: currentUserId,
                    receiver: otherUserId
                },
                {
                    requester: otherUserId,
                    receiver: currentUserId
                }
            ]
        })
            .sort({ createdAt: -1 })
            .populate("requester", "fullName")
            .populate("receiver", "fullName");

        return res.status(200).json({ sessions });

    } catch (error) {
        console.error("Get sessions error:", error);

        return res.status(500).json({
            message: error.message
        });
    }
};


// ACCEPT OR REJECT SESSION
const respondSession = async (req, res) => {
    try {
        const currentUserId = req.user.userId;
        const { sessionId } = req.params;
        const { status } = req.body;

        if (!mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({
                message: "Invalid session ID."
            });
        }

        if (!["accepted", "rejected"].includes(status)) {
            return res.status(400).json({
                message: "Choose accept or reject."
            });
        }

        const session = await LearningSession.findOne({
            _id: sessionId,
            receiver: currentUserId,
            status: "pending"
        });

        if (!session) {
            return res.status(404).json({
                message: "Pending session request not found."
            });
        }

        session.status = status;
        await session.save();

        const populatedSession = await LearningSession.findById(session._id)
            .populate("requester", "fullName")
            .populate("receiver", "fullName");

        const io = req.app.get("io");

        if (io) {
            io.to(String(session.requester)).emit(
                "learningSessionUpdated",
                populatedSession
            );

            io.to(String(session.receiver)).emit(
                "learningSessionUpdated",
                populatedSession
            );
        }

        return res.status(200).json({
            message: status === "accepted"
                ? "Session accepted successfully!"
                : "Session request rejected.",
            session: populatedSession
        });

    } catch (error) {
        console.error("Respond session error:", error);

        return res.status(500).json({
            message: error.message
        });
    }
};

module.exports = {
    createSession,
    getSessions,
    respondSession
};
