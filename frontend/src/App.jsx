import React, { useState, useEffect } from "react";
import { API_URL } from "./config.js";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import AppLayout from "./components/AppLayout.jsx";

import Login from "./Login.jsx";
import Signup from "./Signup.jsx";

// Forgot Password Pages
import ForgotPassword from "./pages/ForgotPassword.jsx";
import VerifyOTP from "./pages/VerifyOTP.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";

// Existing Pages
import Dashboard from "./pages/Dashboard.jsx";
import LearnSkills from "./pages/LearnSkills.jsx";
import FindPeople from "./pages/FindPeople.jsx";
import MySkills from "./pages/MySkills.jsx";
import Profile from "./pages/Profile.jsx";
import Exchanges from "./pages/Exchanges.jsx";
import ReceivedRequests from "./pages/ReceivedRequests.jsx";
import MyConnections from "./pages/MyConnections.jsx";
import Chat from "./pages/Chat.jsx";
import LearningPlans from "./pages/LearningPlans.jsx";

// Admin (separate module)
import AdminLayout from "./pages/admin/AdminLayout.jsx";
import AdminLogin from "./pages/admin/AdminLogin.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import AdminStudents from "./pages/admin/AdminStudents.jsx";
import AdminSkills from "./pages/admin/AdminSkills.jsx";
import AdminExchanges from "./pages/admin/AdminExchanges.jsx";
import AdminConnections from "./pages/admin/AdminConnections.jsx";
import AdminChats from "./pages/admin/AdminChats.jsx";
import AdminReports from "./pages/admin/AdminReports.jsx";
import AdminFeedback from "./pages/admin/AdminFeedback.jsx";
import AdminProfile from "./pages/admin/AdminProfile.jsx";

// Protected Route
function ProtectedRoute() {
  const [status, setStatus] = useState("checking");

  const token = localStorage.getItem("skillswapToken");

  useEffect(() => {
    let isActive = true;

    const verifyUser = async () => {
      if (!token) {
        if (isActive) setStatus("unauthorized");
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/auth/me`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        if (!response.ok) {
          localStorage.removeItem("skillswapToken");
          localStorage.removeItem("skillswapUser");

          if (isActive) setStatus("unauthorized");
          return;
        }

        const data = await response.json();

        localStorage.setItem(
          "skillswapUser",
          JSON.stringify(data.user)
        );

        if (isActive) setStatus("authorized");

      } catch (error) {
        console.log("Token Verification Error:", error);

        if (isActive) setStatus("server-error");
      }
    };

    verifyUser();

    return () => {
      isActive = false;
    };
  }, [token]);

  if (status === "checking") {
    return <h2>Verifying your account...</h2>;
  }

  if (status === "unauthorized") {
    return <Navigate to="/login" replace />;
  }

  if (status === "server-error") {
    return (
      <div style={{ textAlign: "center", marginTop: "100px" }}>
        <h2>Unable to verify your account</h2>
        <p>Please check whether the backend server is running.</p>
        <button onClick={() => window.location.reload()}>
          Try Again
        </button>
      </div>
    );
  }

  return <AppLayout />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Public Pages */}
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Forgot Password Pages */}
        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/verify-otp"
          element={<VerifyOTP />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />

        {/* Admin (separate login + protected admin area) */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="skills" element={<AdminSkills />} />
          <Route path="exchanges" element={<AdminExchanges />} />
          <Route path="connections" element={<AdminConnections />} />
          <Route path="chats" element={<AdminChats />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="profile" element={<AdminProfile />} />
        </Route>

        {/* Protected Pages */}
        <Route element={<ProtectedRoute />}>

          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/learn-skills" element={<LearnSkills />} />
          <Route path="/find-people" element={<FindPeople />} />
          <Route path="/my-skills" element={<MySkills />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/exchanges" element={<Exchanges />} />

          <Route
            path="/received-requests"
            element={<ReceivedRequests />}
          />

          <Route
            path="/my-connections"
            element={<MyConnections />}
          />

          {/* Learning Plans */}
          <Route
            path="/learning-plans"
            element={<LearningPlans />}
          />

          {/* Chat Page */}
          <Route path="/chat/:userId" element={<Chat />} />

        </Route>

        {/* Unknown URL */}
        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;



