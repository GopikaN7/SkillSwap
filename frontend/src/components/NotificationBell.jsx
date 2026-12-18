import { API_URL } from "../config.js";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Users, ArrowLeftRight } from "lucide-react";
import "./NotificationBell.css";

const API = API_URL;

function NotificationBell() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const token = localStorage.getItem("skillswapToken");

  const fetchNotifications = async () => {
    try {
      const response = await fetch(`${API}/notifications`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) return;

      const data = await response.json();
      setNotifications(data.notifications || []);

      const unread = (data.notifications || []).filter(
        item => !item.isRead
      ).length;

      setUnreadCount(unread);

    } catch (error) {
      console.log("Notification Error:", error);
    }
  };

  useEffect(() => {
    if (!token) return;

    fetchNotifications();

    const interval = setInterval(fetchNotifications, 5000);

    return () => clearInterval(interval);
  }, [token]);

  const handleNotificationClick = async (notification) => {
    try {
      if (!notification.isRead) {
        await fetch(
          `${API}/notifications/${notification._id}/read`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );
      }

      setIsOpen(false);
      await fetchNotifications();

      switch (notification.type) {
        case "connection_request":
          navigate("/received-requests");
          break;

        case "connection_accepted":
          navigate("/my-connections");
          break;

        case "exchange_request":
        case "exchange_accepted":
        case "exchange_rejected":
          navigate("/exchanges");
          break;

        default:
          navigate("/dashboard");
      }

    } catch (error) {
      console.log("Notification Click Error:", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const response = await fetch(
        `${API}/notifications/read-all`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (response.ok) {
        await fetchNotifications();
      }

    } catch (error) {
      console.log("Mark All Error:", error);
    }
  };

  return (
    <div className="notification-wrapper">

      <button
        className="notification-bell"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
      >
        <Bell size={20} aria-hidden="true" />

        {unreadCount > 0 && (
          <span className="notification-count">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-panel">

          <div className="notification-heading">
            <h3>Notifications</h3>

            {unreadCount > 0 && (
              <button onClick={markAllAsRead}>
                Mark all read
              </button>
            )}
          </div>

          <div className="notification-list">

            {notifications.length > 0 ? (
              notifications.map(notification => (
                <div
                  key={notification._id}
                  className={`notification-item ${
                    !notification.isRead ? "unread" : ""
                  }`}
                  onClick={() =>
                    handleNotificationClick(notification)
                  }
                >
                  <div className="notification-icon">
                    {notification.type.includes("exchange")
                      ? <ArrowLeftRight size={16} aria-hidden="true" />
                      : <Users size={16} aria-hidden="true" />}
                  </div>

                  <div className="notification-content">
                    <p>{notification.message}</p>

                    <small>
                      {new Date(
                        notification.createdAt
                      ).toLocaleString()}
                    </small>
                  </div>

                  {!notification.isRead && (
                    <span className="unread-dot"></span>
                  )}
                </div>
              ))
            ) : (
              <p className="no-notifications">
                No notifications yet.
              </p>
            )}

          </div>
        </div>
      )}

    </div>
  );
}

export default NotificationBell;
