
const nodemailer = require("nodemailer");
const tls = require("tls");

// ==========================================
// SMTP CONFIGURATION (Gmail App Password)
// ==========================================

const SMTP_HOST =
    (process.env.SMTP_HOST || "smtp.gmail.com").trim();

const configuredPort = Number(process.env.SMTP_PORT || 465);
const SMTP_PORT =
    Number.isInteger(configuredPort) && configuredPort > 0
        ? configuredPort
        : 465;

// Gmail displays App Passwords with spaces ("abcd efgh ...").
// Removing the spaces makes copy/paste from Google's page more reliable.
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS
    ? process.env.SMTP_PASS.replace(/\s+/g, "")
    : undefined;

const isMailerConfigured = Boolean(
    SMTP_HOST && SMTP_USER && SMTP_PASS
);

// Node only trusts its bundled Mozilla roots by default. Antivirus/network
// TLS inspection tools (for example Avast Web/Mail Shield) install their root
// certificate in the Windows certificate store. Adding the OS-trusted roots
// lets SMTP connect without ever disabling certificate verification.
// Set SMTP_USE_SYSTEM_CA=false to use only Node's bundled roots.
function buildTrustedCAs() {
    if (process.env.SMTP_USE_SYSTEM_CA === "false") {
        return undefined;
    }

    try {
        const defaultCAs =
            typeof tls.getCACertificates === "function"
                ? tls.getCACertificates("default")
                : tls.rootCertificates;

        const systemCAs =
            typeof tls.getCACertificates === "function"
                ? tls.getCACertificates("system")
                : [];

        const combined = Array.from(
            new Set([...(defaultCAs || []), ...(systemCAs || [])])
        );

        return combined.length > 0 ? combined : undefined;
    } catch (error) {
        console.warn(
            "Could not load OS CA certificates for SMTP:",
            error.message
        );
        return undefined;
    }
}

const trustedCAs = buildTrustedCAs();

// Never disable certificate verification. The CA list only expands trust to
// roots that the operating system already trusts.
const transporter = isMailerConfigured
    ? nodemailer.createTransport({
        host: SMTP_HOST,
        port: SMTP_PORT,
        // 465 uses implicit TLS, 587 uses STARTTLS.
        secure: SMTP_PORT === 465,
        requireTLS: SMTP_PORT !== 465,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS
        },
        tls: {
            rejectUnauthorized: true,
            minVersion: "TLSv1.2",
            ...(trustedCAs ? { ca: trustedCAs } : {})
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000
    })
    : null;

function describeMailError(error) {
    return {
        code: error?.code,
        command: error?.command,
        responseCode: error?.responseCode,
        message: error?.message
    };
}

async function verifyMailer() {
    if (!transporter) {
        console.warn(
            "SMTP is not configured. Set SMTP_HOST, SMTP_PORT, " +
            "SMTP_USER and SMTP_PASS in backend/.env."
        );
        return false;
    }

    try {
        await transporter.verify();
        console.log("SMTP server ready.");
        return true;
    } catch (error) {
        console.error(
            "SMTP connection failed:",
            describeMailError(error)
        );

        if (
            error?.code === "ETLS" ||
            error?.code === "ESOCKET" ||
            /certificate/i.test(error?.message || "")
        ) {
            console.error(
                "TLS certificate verification failed. Certificate " +
                "verification is intentionally enabled. Fix the server " +
                "certificate/CA or the network interception instead of " +
                "disabling TLS verification."
            );
        }

        return false;
    }
}

async function sendPasswordResetOTP({ to, otp, expiresInMinutes = 5 }) {
    if (!transporter) {
        const error = new Error("SMTP is not configured");
        error.code = "SMTP_NOT_CONFIGURED";
        throw error;
    }

    const text = [
        "SkillSwap Password Reset",
        "",
        `Your password reset OTP is: ${otp}`,
        "",
        `This OTP expires in ${expiresInMinutes} minutes.`,
        "If you did not request a password reset, you can ignore this email.",
        "",
        "Never share this OTP with anyone."
    ].join("\n");

    const html = `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#29243d;">
            <h2 style="color:#7048e8;margin:0 0 12px;">SkillSwap Password Reset</h2>

            <p style="font-size:15px;line-height:1.6;">
                Use the following 6-digit OTP to reset your SkillSwap password:
            </p>

            <div style="text-align:center;margin:26px 0;">
                <span style="
                    display:inline-block;
                    padding:14px 22px;
                    border-radius:10px;
                    background:#f1ecff;
                    color:#7048e8;
                    font-size:32px;
                    font-weight:bold;
                    letter-spacing:8px;
                ">${otp}</span>
            </div>

            <p style="font-size:14px;line-height:1.6;">
                This OTP expires in <strong>${expiresInMinutes} minutes</strong>.
            </p>

            <p style="font-size:14px;line-height:1.6;color:#777;">
                If you did not request this password reset, please ignore this
                email. Never share this OTP with anyone.
            </p>
        </div>
    `;

    return transporter.sendMail({
        from: `"SkillSwap" <${SMTP_USER}>`,
        to,
        subject: "SkillSwap password reset code",
        text,
        html
    });
}

module.exports = {
    sendPasswordResetOTP,
    verifyMailer,
    isMailerConfigured,
    describeMailError
};
