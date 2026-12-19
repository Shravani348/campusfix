import { Navigate, Outlet, useLocation } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { normalizeRole } from "../utils/auth.js";

// Restrict access to authenticated users and permitted roles.
function ProtectedRoute({ allowedRoles = [] }) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // Wait for initial session verification so valid users are not prematurely redirected.
  if (loading) {
    return (
      <main
        className="page-container"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
          gap: "12px",
          color: "var(--text-secondary)",
        }}
      >
        <RefreshCw size={22} className="spin-icon" />
        <span>Verifying session...</span>
      </main>
    );
  }

  // Redirect users who are not logged in (or whose token expired).
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const userRole = normalizeRole(user?.role);
  const normalizedAllowed = allowedRoles.map(normalizeRole).filter(Boolean);

  // Prevent users from accessing another role's pages.
  if (!userRole || !normalizedAllowed.includes(userRole)) {
    return <Navigate to="/unauthorized" state={{ from: location }} replace />;
  }

  // Render the requested page when access is permitted.
  return <Outlet />;
}

export default ProtectedRoute;
