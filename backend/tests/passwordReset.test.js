
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");

// Use a dedicated test database and fake SMTP settings. The mailer is
// mocked below, so no real email is sent and no Gmail credentials are used.
process.env.MONGO_URI =
    process.env.TEST_MONGO_URI ||
    "mongodb://127.0.0.1:27017/skillswap_password_reset_test";
process.env.JWT_SECRET = "test-jwt-secret";
process.env.SMTP_HOST = "smtp.gmail.com";
process.env.SMTP_PORT = "465";
process.env.SMTP_USER = "test@example.com";
process.env.SMTP_PASS = "test app password";

const nodemailer = require("nodemailer");

const sentEmails = [];
let failNextSend = false;

// Patch Nodemailer before the mailer module is loaded.
nodemailer.createTransport = () => ({
    verify: async () => true,
    sendMail: async (mail) => {
        if (failNextSend) {
            failNextSend = false;

            const error = new Error(
                "self signed certificate in certificate chain"
            );
            error.code = "ESOCKET";

            throw error;
        }

        sentEmails.push(mail);

        return {
            accepted: [mail.to],
            rejected: []
        };
    }
});

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const authRoutes = require("../routes/authRoutes");

const GENERIC_MESSAGE =
    "If an account with that email exists, a 6-digit OTP has been sent.";

let server;
let baseUrl;

async function post(route, body) {
    const response = await fetch(`${baseUrl}/api/auth${route}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    let data = {};

    try {
        data = await response.json();
    } catch (error) {
        data = {};
    }

    return { status: response.status, data };
}

async function createUser(email, password) {
    return User.create({
        fullName: "Reset Test User",
        email,
        password: await bcrypt.hash(password, 10)
    });
}

async function getResetState(email) {
    return User.findOne({ email })
        .select(
            "+resetOTP +resetOTPExpiry +resetOTPAttempts +resetOTPLastSentAt"
        )
        .lean();
}

function extractOTP(mail) {
    const match = String(mail.text || "").match(/OTP is:\s*(\d{6})/);

    assert.ok(match, "The OTP must be present in the email body");

    return match[1];
}

before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await mongoose.connection.dropDatabase();

    const app = express();

    app.use(express.json());
    app.use("/api/auth", authRoutes);

    server = app.listen(0, "127.0.0.1");

    await once(server, "listening");

    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }

    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

test("complete email OTP password reset flow", async (t) => {
    const email = "reset.flow@example.com";
    const oldPassword = "OldPassword123";
    const newPassword = "BrandNewPass456";

    let otp = "";

    await createUser(email, oldPassword);

    await t.test("sends a hashed, expiring OTP by email", async () => {
        sentEmails.length = 0;

        const response = await post("/forgot-password", { email });

        assert.equal(response.status, 200);
        assert.equal(response.data.message, GENERIC_MESSAGE);
        assert.equal(response.data.expiresInSeconds, 300);
        assert.equal(sentEmails.length, 1);

        const mail = sentEmails[0];

        assert.equal(mail.to, email);
        assert.match(mail.subject, /SkillSwap/i);
        assert.match(String(mail.html), /6-digit OTP/i);

        otp = extractOTP(mail);

        assert.match(otp, /^\d{6}$/);
        assert.ok(!JSON.stringify(response.data).includes(otp));

        const state = await getResetState(email);

        assert.ok(state.resetOTP);
        assert.notEqual(state.resetOTP, otp);
        assert.equal(await bcrypt.compare(otp, state.resetOTP), true);
        assert.equal(state.resetOTPAttempts, 0);
        assert.ok(state.resetOTPLastSentAt);

        const ttl = state.resetOTPExpiry.getTime() - Date.now();

        assert.ok(ttl > 4 * 60 * 1000);
        assert.ok(ttl <= 5 * 60 * 1000 + 2000);
    });

    await t.test("does not reveal whether an email is registered", async () => {
        sentEmails.length = 0;

        const response = await post("/forgot-password", {
            email: "not.registered@example.com"
        });

        assert.equal(response.status, 200);
        assert.equal(response.data.message, GENERIC_MESSAGE);
        assert.equal(sentEmails.length, 0);
    });

    await t.test("enforces the OTP resend cooldown", async () => {
        const response = await post("/forgot-password", { email });

        assert.equal(response.status, 429);
        assert.match(response.data.message, /60 seconds/i);
    });

    await t.test("rejects an incorrect OTP and records the attempt", async () => {
        const wrongOTP = otp === "000000" ? "111111" : "000000";

        const response = await post("/verify-otp", {
            email,
            otp: wrongOTP
        });

        assert.equal(response.status, 400);
        assert.match(response.data.message, /Invalid or expired OTP/);

        const state = await getResetState(email);

        assert.equal(state.resetOTPAttempts, 1);
        assert.ok(state.resetOTP);
    });

    await t.test("verifies the correct OTP", async () => {
        const response = await post("/verify-otp", { email, otp });

        assert.equal(response.status, 200);
        assert.match(response.data.message, /verified/i);

        const state = await getResetState(email);

        assert.equal(state.resetOTPAttempts, 0);
        assert.ok(state.resetOTP);
    });

    await t.test("rejects a password shorter than 8 characters", async () => {
        const response = await post("/reset-password", {
            email,
            otp,
            newPassword: "short"
        });

        assert.equal(response.status, 400);
        assert.match(response.data.message, /at least 8 characters/i);
    });

    await t.test("rejects mismatched passwords", async () => {
        const response = await post("/reset-password", {
            email,
            otp,
            newPassword,
            confirmPassword: "DifferentPass789"
        });

        assert.equal(response.status, 400);
        assert.match(response.data.message, /do not match/i);
    });

    await t.test("rejects an incorrect OTP during reset", async () => {
        const wrongOTP = otp === "000000" ? "111111" : "000000";

        const response = await post("/reset-password", {
            email,
            otp: wrongOTP,
            newPassword
        });

        assert.equal(response.status, 400);

        const state = await getResetState(email);

        assert.equal(state.resetOTPAttempts, 1);
    });

    await t.test("resets the password and clears OTP state", async () => {
        const response = await post("/reset-password", {
            email,
            otp,
            newPassword,
            confirmPassword: newPassword
        });

        assert.equal(response.status, 200);
        assert.match(response.data.message, /reset successful/i);

        const state = await getResetState(email);

        assert.equal(state.resetOTP, null);
        assert.equal(state.resetOTPExpiry, null);
        assert.equal(state.resetOTPAttempts, 0);
        assert.equal(state.resetOTPLastSentAt, null);

        const user = await User.findOne({ email });

        assert.notEqual(user.password, newPassword);
        assert.equal(
            await bcrypt.compare(newPassword, user.password),
            true
        );
        assert.equal(
            await bcrypt.compare(oldPassword, user.password),
            false
        );
    });

    await t.test("prevents OTP reuse after a successful reset", async () => {
        const resetResponse = await post("/reset-password", {
            email,
            otp,
            newPassword: "AnotherPass789"
        });

        assert.equal(resetResponse.status, 400);

        const verifyResponse = await post("/verify-otp", { email, otp });

        assert.equal(verifyResponse.status, 400);
    });

    await t.test("logs in with the new password only", async () => {
        const newLogin = await post("/login", {
            email,
            password: newPassword
        });

        assert.equal(newLogin.status, 200);
        assert.ok(newLogin.data.token);

        const oldLogin = await post("/login", {
            email,
            password: oldPassword
        });

        assert.equal(oldLogin.status, 400);

        const meResponse = await fetch(`${baseUrl}/api/auth/me`, {
            headers: {
                Authorization: `Bearer ${newLogin.data.token}`
            }
        });

        const meData = await meResponse.json();

        assert.equal(meResponse.status, 200);
        assert.equal(meData.user.email, email);
        assert.equal(meData.user.password, undefined);
        assert.equal(meData.user.resetOTP, undefined);
        assert.equal(meData.user.resetOTPExpiry, undefined);
    });

    await t.test("clears stored OTP when sending email fails", async () => {
        const failingEmail = "mail.failure@example.com";

        await createUser(failingEmail, oldPassword);

        sentEmails.length = 0;
        failNextSend = true;

        const response = await post("/forgot-password", {
            email: failingEmail
        });

        assert.equal(response.status, 500);
        assert.equal(sentEmails.length, 0);
        assert.ok(
            !/certificate|ESOCKET|smtp/i.test(response.data.message),
            "The API must not expose SMTP details"
        );

        const state = await getResetState(failingEmail);

        assert.equal(state.resetOTP, null);
        assert.equal(state.resetOTPExpiry, null);
        assert.equal(state.resetOTPAttempts, 0);
        assert.equal(state.resetOTPLastSentAt, null);
    });

    await t.test("rejects an expired OTP and clears it", async () => {
        const expiredEmail = "expired.otp@example.com";

        await createUser(expiredEmail, oldPassword);

        sentEmails.length = 0;

        const forgotResponse = await post("/forgot-password", {
            email: expiredEmail
        });

        assert.equal(forgotResponse.status, 200);
        assert.equal(sentEmails.length, 1);

        const expiredOTP = extractOTP(sentEmails[0]);

        await User.updateOne(
            { email: expiredEmail },
            { $set: { resetOTPExpiry: new Date(Date.now() - 1000) } }
        );

        const verifyResponse = await post("/verify-otp", {
            email: expiredEmail,
            otp: expiredOTP
        });

        assert.equal(verifyResponse.status, 400);
        assert.match(verifyResponse.data.message, /Invalid or expired OTP/);

        const state = await getResetState(expiredEmail);

        assert.equal(state.resetOTP, null);
        assert.equal(state.resetOTPExpiry, null);
    });

    await t.test("invalidates the OTP after five incorrect attempts", async () => {
        const lockEmail = "lockout@example.com";
        const lockOTP = "654321";

        await createUser(lockEmail, oldPassword);

        await User.updateOne(
            { email: lockEmail },
            {
                $set: {
                    resetOTP: await bcrypt.hash(lockOTP, 10),
                    resetOTPExpiry: new Date(Date.now() + 5 * 60 * 1000),
                    resetOTPAttempts: 0,
                    resetOTPLastSentAt: new Date()
                }
            }
        );

        for (let attempt = 0; attempt < 5; attempt += 1) {
            const response = await post("/verify-otp", {
                email: lockEmail,
                otp: "111111"
            });

            assert.equal(response.status, 400);
        }

        const lockedState = await getResetState(lockEmail);

        assert.equal(lockedState.resetOTP, null);
        assert.equal(lockedState.resetOTPExpiry, null);

        const correctAfterLock = await post("/verify-otp", {
            email: lockEmail,
            otp: lockOTP
        });

        assert.equal(correctAfterLock.status, 400);
    });

    await t.test("rate limits repeated OTP requests", async () => {
        const response = await post("/forgot-password", {
            email: "rate.limit@example.com"
        });

        assert.equal(response.status, 429);
        assert.match(response.data.message, /Too many OTP requests/i);
    });
});
