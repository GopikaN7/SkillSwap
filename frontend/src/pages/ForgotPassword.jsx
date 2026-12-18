
import { API_URL } from "../config.js";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KeyRound, ArrowLeft } from "lucide-react";
import "./ForgotPassword.css";

const DEFAULT_OTP_TTL_SECONDS = 5 * 60;

function ForgotPassword() {
  const navigate = useNavigate();

  const [email, setEmail] = useState(
    sessionStorage.getItem("resetEmail") || ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/forgot-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email: normalizedEmail })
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
          data.message || "Unable to send OTP. Please try again."
        );
        return;
      }

      const ttlSeconds =
        Number(data.expiresInSeconds) > 0
          ? Number(data.expiresInSeconds)
          : DEFAULT_OTP_TTL_SECONDS;

      // The email/OTP are carried between the public pages using
      // sessionStorage only. The OTP itself is still verified by the server.
      sessionStorage.setItem("resetEmail", normalizedEmail);
      sessionStorage.setItem(
        "resetOTPExpiresAt",
        String(Date.now() + ttlSeconds * 1000)
      );
      sessionStorage.setItem(
        "resetOTPLastSentAt",
        String(Date.now())
      );
      sessionStorage.removeItem("resetOTP");

      navigate("/verify-otp");

    } catch {
      setError("Cannot connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-page">
      <div className="forgot-box">

        <div className="forgot-icon"><KeyRound size={34} aria-hidden="true" /></div>

        <h1>SkillSwap</h1>
        <h2>Forgot Password?</h2>

        <p>
          Enter your registered email address. We'll send a 6-digit
          OTP that expires in 5 minutes.
        </p>

        <form onSubmit={handleSubmit}>

          <label htmlFor="forgot-email">Email Address</label>

          <input
            id="forgot-email"
            type="email"
            placeholder="Enter your registered email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          {error && (
            <p className="forgot-error" role="alert">{error}</p>
          )}

          <button type="submit" disabled={loading}>
            {loading ? "Sending OTP..." : "Send OTP"}
          </button>

        </form>

        <Link to="/login" className="back-login">
          <ArrowLeft size={14} aria-hidden="true" /> Back to Login
        </Link>

      </div>
    </div>
  );
}

export default ForgotPassword;


