require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

const BCRYPT_ROUNDS = 10;

const normalizeEmail = (value) =>
    typeof value === "string" ? value.trim().toLowerCase() : "";

const normalizeName = (value) =>
    typeof value === "string" ? value.trim() : "";

/**
 * Upsert the admin account from environment variables.
 * - Finds the admin by ADMIN_EMAIL (trimmed + lowercased).
 * - If found: updates name, role, and re-hashes ADMIN_PASSWORD (bcrypt, once).
 * - If not found: creates the admin with a bcrypt-hashed password.
 *
 * Assumes a MongoDB connection is already established when `manageConnection`
 * is false (server startup). When run as a standalone script it manages its
 * own connection.
 */
const seedAdmin = async ({ manageConnection = false } = {}) => {
    const mongoURI =
        process.env.MONGO_URI ||
        process.env.MONGODB_URI ||
        process.env.MONGO_URL;

    const adminName = normalizeName(process.env.ADMIN_NAME) || "SkillSwap Admin";
    const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
    const adminPassword =
        typeof process.env.ADMIN_PASSWORD === "string"
            ? process.env.ADMIN_PASSWORD
            : "";

    if (!adminEmail || !adminPassword) {
        throw new Error("ADMIN_EMAIL or ADMIN_PASSWORD is missing in environment variables");
    }

    if (adminPassword.length < 8) {
        throw new Error("ADMIN_PASSWORD must contain at least 8 characters");
    }

    let connectedHere = false;

    try {
        if (manageConnection) {
            if (!mongoURI) {
                throw new Error("MongoDB connection URL is missing in environment variables");
            }
            await mongoose.connect(mongoURI);
            connectedHere = true;
            console.log("MongoDB Connected Successfully!");
        }

        // Hash exactly once here. The User model has no pre-save password hook,
        // so this is the only place the admin password is hashed.
        const hashedPassword = await bcrypt.hash(adminPassword, BCRYPT_ROUNDS);

        const existingAdmin = await User.findOne({ email: adminEmail });

        if (existingAdmin) {
            existingAdmin.fullName = adminName;
            existingAdmin.email = adminEmail;
            existingAdmin.role = "admin";
            existingAdmin.password = hashedPassword;
            await existingAdmin.save();

            console.log(`[admin-seed] Admin account updated (email: ${adminEmail}).`);
            return { action: "updated", email: adminEmail };
        }

        await User.create({
            fullName: adminName,
            email: adminEmail,
            password: hashedPassword,
            role: "admin"
        });

        console.log(`[admin-seed] Admin account created (email: ${adminEmail}).`);
        return { action: "created", email: adminEmail };
    } finally {
        if (connectedHere) {
            await mongoose.disconnect();
            console.log("MongoDB Disconnected");
        }
    }
};

module.exports = { seedAdmin, normalizeEmail };

if (require.main === module) {
    seedAdmin({ manageConnection: true })
        .then(() => {
            process.exit(0);
        })
        .catch((error) => {
            console.error("[admin-seed] Admin seed failed:", error.message);
            process.exit(1);
        });
}
