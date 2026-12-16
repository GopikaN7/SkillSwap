
const User = require("../models/User");
const Connection = require("../models/Connection");

// GET ALL USERS EXCEPT LOGGED-IN USER
const getAllUsers = async (req, res) => {
    try {
        const currentUserId = req.user.id;

        const users = await User.find({
            _id: { $ne: currentUserId }
        })
        .select("fullName email department bio teachSkills learnSkills createdAt")
        .sort({ createdAt: -1 })
        .lean();

        // Fetch existing connections involving current user
        const connections = await Connection.find({
            $or: [
                { sender: currentUserId },
                { receiver: currentUserId }
            ],
            status: { $in: ["pending", "accepted"] }
        }).lean();

        const usersWithStatus = users.map((person) => {
            const relation = connections.find((connection) => {
                return (
                    String(connection.sender) === String(person._id) ||
                    String(connection.receiver) === String(person._id)
                );
            });

            let connectionStatus = "none";

            if (relation) {
                if (relation.status === "accepted") {
                    connectionStatus = "accepted";
                } else if (
                    String(relation.sender) === String(currentUserId)
                ) {
                    connectionStatus = "sent";
                } else {
                    connectionStatus = "received";
                }
            }

            return {
                ...person,
                connectionStatus
            };
        });

        res.status(200).json({
            message: "Users fetched successfully!",
            currentUserId,
            users: usersWithStatus
        });

    } catch (error) {
        console.log("Get Users Error:", error);

        res.status(500).json({
            message: "Unable to fetch users."
        });
    }
};

module.exports = { getAllUsers };
