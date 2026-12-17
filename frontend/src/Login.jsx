import { useState } from "react";
import { API_URL } from "./config.js";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "./Login.css";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [successMessage] = useState(
    location.state?.successMessage || ""
  );
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email, password })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        const serverMessage = (data.message || "").toLowerCase();

        if (
          serverMessage.includes("invalid user") ||
          serverMessage.includes("user not found") ||
          serverMessage.includes("account not found")
        ) {
          setError(
            "Account not found! Please Sign Up first to continue."
          );
        } else {
          setError(
            data.message || "Invalid email or password. Please try again."
          );
        }

        return;
      }

      const verifyResponse = await fetch(
        `${API_URL}/auth/me`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${data.token}`
          }
        }
      );

      const verifyData = await verifyResponse.json();

      if (!verifyResponse.ok) {
        setError("Token verification failed. Please login again.");
        return;
      }

      localStorage.setItem("skillswapToken", data.token);

      localStorage.setItem(
        "skillswapUser",
        JSON.stringify(verifyData.user)
      );

      navigate("/dashboard");

    } catch {
      setError("Cannot connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-box">

        <h1>SkillSwap</h1>
        <h2>Welcome Back!</h2>
        <p>Login to continue your skill journey</p>

        <form onSubmit={handleLogin}>

          <label>Email Address</label>
          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <div className="forgot-password-link">
            <Link to="/forgot-password">
              Forgot Password?
            </Link>
          </div>

          {successMessage && (
            <p className="login-success" role="status">
              {successMessage}
            </p>
          )}

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading}>
            {loading ? "Verifying..." : "Login"}
          </button>

        </form>

        <p className="signup">
          Don't have an account?
          <Link to="/signup"> Sign Up</Link>
        </p>

        <p className="admin-login-entry">
          <Link to="/admin/login">Admin Login</Link>
        </p>

      </div>
    </div>
  );
}

export default Login;



