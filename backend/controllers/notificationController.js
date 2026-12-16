
const Notification = require("../models/Notification");

// GET ALL NOTIFICATIONS
const getNotifications = async (req, res) => {
  try {
    const userId = req.user.userId;

    const notifications = await Notification.find({
      recipient: userId
    })
      .populate("sender", "fullName")
      .sort({ createdAt: -1 });

    res.status(200).json({
      notifications
    });

  } catch (error) {
    console.log("Get Notifications Error:", error);

    res.status(500).json({
      message: "Unable to fetch notifications."
    });
  }
};

// GET UNREAD NOTIFICATION COUNT
const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.userId;

    const count = await Notification.countDocuments({
      recipient: userId,
      isRead: false
    });

    res.status(200).json({
      count
    });

  } catch (error) {
    console.log("Unread Count Error:", error);

    res.status(500).json({
      message: "Unable to get unread count."
    });
  }
};

// MARK ONE NOTIFICATION AS READ
const markAsRead = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        recipient: userId
      },
      {
        isRead: true
      },
      {
        new: true
      }
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found."
      });
    }

    res.status(200).json({
      message: "Notification marked as read.",
      notification
    });

  } catch (error) {
    console.log("Mark Notification Error:", error);

    res.status(500).json({
      message: "Unable to update notification."
    });
  }
};

// MARK ALL NOTIFICATIONS AS READ
const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.userId;

    await Notification.updateMany(
      {
        recipient: userId,
        isRead: false
      },
      {
        isRead: true
      }
    );

    res.status(200).json({
      message: "All notifications marked as read."
    });

  } catch (error) {
    console.log("Mark All Notifications Error:", error);

    res.status(500).json({
      message: "Unable to update notifications."
    });
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead
};
