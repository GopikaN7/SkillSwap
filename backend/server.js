
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const http = require("http");
const path = require("path");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const { verifyMailer } = require("./config/mailer");
const { seedAdmin } = require("./createAdmin");

// ROUTES
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const connectionRoutes = require("./routes/connectionRoutes");
const messageRoutes = require("./routes/messageRoutes");
const skillRoutes = require("./routes/skillRoutes");
const exchangeRoutes = require("./routes/exchangeRoutes");
const learningPlanRoutes = require("./routes/learningPlanRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const certificateRoutes = require("./routes/certificateRoutes");

// LEARNING SESSION ROUTE
const learningSessionRoutes = require("./routes/learningSessionRoutes");

// ADMIN + REPORT ROUTES (separate module)
const adminRoutes = require("./routes/adminRoutes");
const reportRoutes = require("./routes/reportRoutes");

const app = express();
const server = http.createServer(app);

// CORS / SOCKET ORIGINS
// Comma-separated list supported (e.g. "https://app.example.com,http://localhost:5173").
// Defaults keep existing local development behavior unchanged.
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => {
        // Allow non-browser requests (no Origin header) such as health checks/curl.
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true
};

// SOCKET.IO
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        credentials: true
    }
});

app.set("io", io);

// MIDDLEWARE
app.use(cors(corsOptions));
app.use(express.json());

// ACCESS UPLOADED FILES
app.use(
    "/uploads",
    express.static(path.join(__dirname, "uploads"))
);

// HOME ROUTE
app.get("/", (req, res) => {
    res.send("Welcome to SkillSwap Backend!");
});

// API ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/connections", connectionRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/skills", skillRoutes);
app.use("/api/exchanges", exchangeRoutes);
app.use("/api/learning-plans", learningPlanRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/certificates", certificateRoutes);

// LEARNING SESSION API
app.use("/api/learning-sessions", learningSessionRoutes);

// ADMIN + REPORTS API
app.use("/api/admin", adminRoutes);
app.use("/api/reports", reportRoutes);

// ONLINE USERS
const onlineUsers = new Map();
const socketUsers = new Map();
const typingTargets = new Map();

// Authenticate every Socket.IO connection with the same JWT used by the
// REST API. This prevents a client from joining another user's room and
// receiving their messages, typing events or presence updates.
io.use((socket, next) => {
    try {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error("Authentication required"));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id || decoded.userId;

        if (!userId) {
            return next(new Error("Invalid or expired token"));
        }

        socket.userId = String(userId);

        next();
    } catch (error) {
        next(new Error("Invalid or expired token"));
    }
});

io.on("connection", (socket) => {

    console.log("User connected:", socket.id);

    // JOIN USER ROOM
    socket.on("joinRoom", (userId) => {

        if (!userId) return;

        // A socket may only join its own authenticated room.
        if (String(userId) !== socket.userId) return;

        const id = socket.userId;

        socket.join(id);
        socketUsers.set(socket.id, id);

        if (!onlineUsers.has(id)) {
            onlineUsers.set(id, new Set());
        }

        onlineUsers.get(id).add(socket.id);

        socket.emit(
            "onlineUsers",
            Array.from(onlineUsers.keys())
        );

        io.emit("userStatus", {
            userId: id,
            status: "online"
        });

        console.log("User online:", id);
    });

    // TYPING
    socket.on("typing", (data) => {

        const senderId = socketUsers.get(socket.id);
        const receiverId = String(data?.receiverId || "");

        if (!senderId || !receiverId || senderId === receiverId) {
            return;
        }

        typingTargets.set(socket.id, receiverId);

        io.to(receiverId).emit("userTyping", {
            userId: senderId
        });
    });

    // STOP TYPING
    socket.on("stopTyping", (data) => {

        const senderId = socketUsers.get(socket.id);

        const receiverId = String(
            data?.receiverId ||
            typingTargets.get(socket.id) ||
            ""
        );

        if (!senderId || !receiverId) return;

        typingTargets.delete(socket.id);

        io.to(receiverId).emit("userStoppedTyping", {
            userId: senderId
        });
    });

    // DISCONNECT
    socket.on("disconnect", () => {

        const senderId = socketUsers.get(socket.id);
        const receiverId = typingTargets.get(socket.id);

        if (senderId && receiverId) {
            io.to(receiverId).emit("userStoppedTyping", {
                userId: senderId
            });
        }

        typingTargets.delete(socket.id);
        socketUsers.delete(socket.id);

        for (const [userId, sockets] of onlineUsers.entries()) {

            if (sockets.has(socket.id)) {

                sockets.delete(socket.id);

                if (sockets.size === 0) {

                    onlineUsers.delete(userId);

                    io.emit("userStatus", {
                        userId,
                        status: "offline"
                    });

                    console.log("User offline:", userId);
                }
            }
        }

        console.log("User disconnected:", socket.id);
    });

});

// START SERVER
const startServer = async () => {

    try {

        await connectDB();

        // Ensure the admin account exists and matches the current env vars.
        // Runs on every start so Render env changes (password/name) take effect.
        try {
            const { action, email } = await seedAdmin();
            console.log(`[startup] Admin seed complete: ${action} (${email}).`);
        } catch (seedError) {
            // Do not block the server if admin env vars are not configured,
            // but make the misconfiguration visible in logs.
            console.error("[startup] Admin seed skipped/failed:", seedError.message);
        }

        const PORT = process.env.PORT || 5000;

        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);

            // Non-blocking SMTP health check. Login and the rest of the app
            // keep working even when SMTP is temporarily unavailable.
            verifyMailer();
        });

    } catch (error) {

        console.error(
            "Server startup failed:",
            error.message
        );

    }
};

startServer();

