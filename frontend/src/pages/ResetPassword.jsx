
import { API_URL } from "../config.js";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { LockKeyhole, ArrowLeft } from "lucide-react";
import "./ResetPassword.css";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

function ResetPassword() {
  const navigate = useNavigate();

  // Read these once so clearing sessionStorage after a successful reset
  // cannot invalidate the page before the redirect to /login.
  const [email] = useState(
    () => sessionStorage.getItem("resetEmail") || ""
  );
  const [otp] = useState(
    () => sessionStorage.getItem("resetOTP") || ""
  );

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!success) {
      return undefined;
    }

    const timeoutId = setTimeout(() => {
      navigate("/login", {
        replace: true,
        state: {
          successMessage:
            "Password reset successful. Please log in with your new password."
        }
      });
    }, 1500);

    return () => clearTimeout(timeoutId);
  }, [success, navigate]);

  const handleReset = async (e) => {
    e.preventDefault();

    if (success) {
      return;
    }

    setError("");
    setMessage("");

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(
        `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`
      );
      return;
    }

    if (newPassword.length > MAX_PASSWORD_LENGTH) {
      setError(
        `Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email,
            otp,
            newPassword,
            confirmPassword
          })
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
          data.message || "Unable to reset password. Please try again."
        );
        return;
      }

      sessionStorage.removeItem("resetEmail");
      sessionStorage.removeItem("resetOTP");
      sessionStorage.removeItem("resetOTPExpiresAt");
      sessionStorage.removeItem("resetOTPLastSentAt");

      setNewPassword("");
      setConfirmPassword("");
      setMessage(
        data.message || "Password reset successful."
      );
      setSuccess(true);

    } catch {
      setError("Unable to connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // All hooks are declared above this guard.
  if (!email || !otp) {
    return <Navigate to="/forgot-password" replace />;
  }

  return (
    <div className="reset-page">
      <div className="reset-box">

        <div className="reset-icon"><LockKeyhole size={34} aria-hidden="true" /></div>

        <h1>SkillSwap</h1>
        <h2>Create New Password</h2>

        <p>
          Choose a new password for <strong>{email}</strong>.
        </p>

        <form onSubmit={handleReset}>

          <label htmlFor="new-password">New Password</label>

          <input
            id="new-password"
            type="password"
            placeholder="Enter new password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            autoFocus
            required
          />

          <p className="password-hint">
            Use at least {MIN_PASSWORD_LENGTH} characters.
          </p>

          <label htmlFor="confirm-password">Confirm Password</label>

          <input
            id="confirm-password"
            type="password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            required
          />

          {error && (
            <p className="reset-error" role="alert">{error}</p>
          )}

          {message && (
            <p className="reset-success" role="status">
              {message}
              {success && " Redirecting to login..."}
            </p>
          )}

          <button type="submit" disabled={loading || success}>
            {loading
              ? "Updating..."
              : success
                ? "Password Updated"
                : "Reset Password"}
          </button>

        </form>

        <div className="reset-links">
          <Link to="/forgot-password">
            Request a new OTP
          </Link>

          <Link to="/login">
            <ArrowLeft size={14} aria-hidden="true" /> Back to Login
          </Link>
        </div>

      </div>
    </div>
  );
}

export default ResetPassword;


