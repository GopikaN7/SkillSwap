
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

const createAdmin = async () => {
    try {
        const mongoURI =
            process.env.MONGO_URI ||
            process.env.MONGODB_URI ||
            process.env.MONGO_URL;

        const adminName =
            process.env.ADMIN_NAME || "SkillSwap Admin";

        const adminEmail =
            process.env.ADMIN_EMAIL?.trim().toLowerCase();

        const adminPassword =
            process.env.ADMIN_PASSWORD;

        if (!mongoURI) {
            throw new Error("MongoDB connection URL is missing in .env");
        }

        if (!adminEmail || !adminPassword) {
            throw new Error("ADMIN_EMAIL or ADMIN_PASSWORD is missing in .env");
        }

        if (adminPassword.length < 8) {
            throw new Error("Admin password must contain at least 8 characters");
        }

        await mongoose.connect(mongoURI);

        console.log("MongoDB Connected Successfully!");

        const existingAdmin = await User.findOne({
            email: adminEmail
        });

        if (existingAdmin) {
            existingAdmin.role = "admin";
            await existingAdmin.save();

            console.log("Existing account promoted to Admin!");
            console.log("Admin Email:", adminEmail);

        } else {
            const hashedPassword = await bcrypt.hash(
                adminPassword,
                10
            );

            await User.create({
                fullName: adminName,
                email: adminEmail,
                password: hashedPassword,
                role: "admin"
            });

            console.log("Admin account created successfully!");
            console.log("Admin Email:", adminEmail);
        }

    } catch (error) {
        console.error("Admin Creation Error:", error.message);

    } finally {
        await mongoose.disconnect();
        console.log("MongoDB Disconnected");
    }
};

createAdmin();
