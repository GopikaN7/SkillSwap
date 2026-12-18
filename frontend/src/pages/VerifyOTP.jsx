
import { API_URL } from "../config.js";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { MailCheck, ArrowLeft } from "lucide-react";
import "./VerifyOTP.css";

const DEFAULT_OTP_TTL_SECONDS = 5 * 60;
const RESEND_COOLDOWN_SECONDS = 60;

function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = String(Math.floor(safeSeconds / 60)).padStart(2, "0");
  const seconds = String(safeSeconds % 60).padStart(2, "0");

  return `${minutes}:${seconds}`;
}

function readStoredTime(key) {
  const value = Number(sessionStorage.getItem(key));

  return Number.isFinite(value) && value > 0 ? value : 0;
}

function VerifyOTP() {
  const navigate = useNavigate();

  const email = sessionStorage.getItem("resetEmail") || "";

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  const [now, setNow] = useState(() => Date.now());

  const [expiresAt, setExpiresAt] = useState(() => {
    const stored = readStoredTime("resetOTPExpiresAt");

    return stored || Date.now() + DEFAULT_OTP_TTL_SECONDS * 1000;
  });

  const [lastSentAt, setLastSentAt] = useState(() =>
    readStoredTime("resetOTPLastSentAt")
  );

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(intervalId);
  }, []);

  const secondsLeft = Math.max(
    0,
    Math.ceil((expiresAt - now) / 1000)
  );

  const resendIn = Math.max(
    0,
    Math.ceil(
      (lastSentAt + RESEND_COOLDOWN_SECONDS * 1000 - now) / 1000
    )
  );

  const isExpired = secondsLeft <= 0;

  const handleVerify = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    if (isExpired) {
      setError("This OTP has expired. Please request a new OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/verify-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email, otp })
        }
      );

      let data = {};

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        setError(data.message || "Invalid OTP. Please try again.");
        return;
      }

      // The OTP is re-verified again by the backend when the password is
      // reset, so storing it for the next step is safe.
      sessionStorage.setItem("resetOTP", otp);

      navigate("/reset-password");

    } catch {
      setError("Unable to connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendIn > 0 || resendLoading) {
      return;
    }

    setError("");
    setMessage("");
    setResendLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/forgot-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email })
        }
      );

      let data = {};

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        setError(
          data.message || "Unable to resend OTP. Please try again."
        );
        return;
      }

      const ttlSeconds =
        Number(data.expiresInSeconds) > 0
          ? Number(data.expiresInSeconds)
          : DEFAULT_OTP_TTL_SECONDS;

      const requestedAt = Date.now();

      setExpiresAt(requestedAt + ttlSeconds * 1000);
      setLastSentAt(requestedAt);
      setNow(requestedAt);
      setOtp("");
      setMessage(
        "A new OTP has been sent. It expires in 5 minutes."
      );

      sessionStorage.setItem(
        "resetOTPExpiresAt",
        String(requestedAt + ttlSeconds * 1000)
      );
      sessionStorage.setItem(
        "resetOTPLastSentAt",
        String(requestedAt)
      );
      sessionStorage.removeItem("resetOTP");

    } catch {
      setError("Unable to connect to server. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  // All hooks are declared above this guard.
  if (!email) {
    return <Navigate to="/forgot-password" replace />;
  }

  return (
    <div className="verify-page">
      <div className="verify-box">

        <div className="verify-icon"><MailCheck size={34} aria-hidden="true" /></div>

        <h1>SkillSwap</h1>
        <h2>Verify OTP</h2>

        <p>
          Enter the 6-digit OTP sent to your registered email address:
        </p>

        <p className="verify-email">{email}</p>

        <p
          className={`verify-expiry${isExpired ? " expired" : ""}`}
          aria-live="polite"
        >
          {isExpired
            ? "OTP expired. Please request a new one."
            : `OTP expires in ${formatTime(secondsLeft)}`}
        </p>

        <form onSubmit={handleVerify}>

          <label htmlFor="otp-input">Enter OTP</label>

          <input
            id="otp-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            maxLength={6}
            autoFocus
            required
          />

          {error && (
            <p className="verify-error" role="alert">{error}</p>
          )}

          {message && (
            <p className="verify-success" role="status">{message}</p>
          )}

          <button
            type="submit"
            disabled={loading || isExpired}
          >
            {loading ? "Verifying..." : "Verify OTP"}
          </button>

        </form>

        <div className="verify-resend">
          <span>Didn't receive the OTP?</span>

          <button
            type="button"
            onClick={handleResend}
            disabled={resendIn > 0 || resendLoading}
          >
            {resendLoading
              ? "Sending..."
              : resendIn > 0
                ? `Resend in ${resendIn}s`
                : "Resend OTP"}
          </button>
        </div>

        <Link to="/forgot-password" className="verify-back">
          <ArrowLeft size={14} aria-hidden="true" /> Change Email
        </Link>

      </div>
    </div>
  );
}

export default VerifyOTP;


