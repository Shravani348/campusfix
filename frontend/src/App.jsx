import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { RefreshCw } from "lucide-react";

import ProtectedRoute from "./components/ProtectedRoute.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import { getDashboardPathByRole } from "./utils/auth.js";

import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Unauthorized from "./pages/Unauthorized.jsx";
import NotFound from "./pages/NotFound.jsx";

import ReporterDashboard from "./pages/ReporterDashboard.jsx";
import MyReports from "./pages/MyReports.jsx";
import TicketDetails from "./pages/TicketDetails.jsx";
import CreateTicket from "./pages/CreateTicket.jsx";
import CommunityIssues from "./pages/CommunityIssues.jsx";
import TechnicianDashboard from "./pages/TechnicianDashboard.jsx";
import TechnicianTicketDetails from "./pages/TechnicianTicketDetails.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminComplaints from "./pages/AdminComplaints.jsx";
import AdminTicketDetails from "./pages/AdminTicketDetails.jsx";
import AdminTechnicians from "./pages/AdminTechnicians.jsx";

import "./App.css";

// Redirect authenticated users to their role-specific dashboard.
function HomeRedirect() {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <main
        className="page-container"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
          gap: "10px",
          color: "var(--text-secondary)",
        }}
      >
        <RefreshCw size={20} className="spin-icon" />
        <span>Loading CampusFix...</span>
      </main>
    );
  }

  if (!isAuthenticated || !user?.role) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getDashboardPathByRole(user.role)} replace />;
}

// Define application navigation and access rules.
function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <Routes>
          {/* Public authentication pages. */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Access-denied page. */}
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* Protected reporter dashboard and child pages. */}
          <Route element={<ProtectedRoute allowedRoles={["reporter"]} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/reporter" element={<ReporterDashboard />} />
              <Route path="/reporter/reports" element={<MyReports />} />
              <Route path="/reporter/community" element={<CommunityIssues />} />
              <Route path="/reporter/create" element={<CreateTicket />} />
              <Route path="/reporter/tickets/:id" element={<TicketDetails />} />
            </Route>
          </Route>

          {/* Protected technician workspace and child pages. */}
          <Route element={<ProtectedRoute allowedRoles={["technician"]} />}>
            <Route element={<DashboardLayout />}>
              <Route
                path="/technician"
                element={<TechnicianDashboard view="overview" />}
              />
              <Route
                path="/technician/assigned"
                element={<TechnicianDashboard view="assigned" />}
              />
              <Route
                path="/technician/in-progress"
                element={<TechnicianDashboard view="in_progress" />}
              />
              <Route
                path="/technician/resolved"
                element={<TechnicianDashboard view="resolved" />}
              />
              <Route
                path="/technician/tickets/:id"
                element={<TechnicianTicketDetails />}
              />
            </Route>
          </Route>

          {/* Protected administrator workspace and child pages. */}
          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route
                path="/admin/complaints"
                element={<AdminComplaints view="all" />}
              />
              <Route
                path="/admin/complaints/unassigned"
                element={<AdminComplaints view="unassigned" />}
              />
              <Route path="/admin/technicians" element={<AdminTechnicians />} />
              <Route
                path="/admin/tickets/:id"
                element={<AdminTicketDetails />}
              />
            </Route>
          </Route>

          {/* Redirect the home page based on the user's role. */}
          <Route path="/" element={<HomeRedirect />} />

          {/* Handle unknown URLs. */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
