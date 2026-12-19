import { Link, useNavigate } from "react-router-dom";
import { ShieldAlert, ArrowLeft, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { formatRoleLabel, getDashboardPathByRole } from "../utils/auth.js";

// Explain that the current user cannot access this page.
function Unauthorized() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const roleLabel = formatRoleLabel(user?.role);
  const dashboardPath = getDashboardPathByRole(user?.role);

  const handleSwitchAccount = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <main className="page-container">
      <section
        className="surface"
        style={{
          maxWidth: "520px",
          margin: "88px auto",
          padding: "40px 32px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "56px",
            height: "56px",
            borderRadius: "16px",
            background: "var(--danger-bg)",
            color: "var(--danger)",
            marginBottom: "18px",
          }}
        >
          <ShieldAlert size={28} />
        </div>

        {/* Display the access-denied message. */}
        <h1 style={{ marginBottom: "10px" }}>Access Denied</h1>

        <p className="muted" style={{ marginBottom: "14px" }}>
          You don&apos;t have permission to access this page.
        </p>

        {isAuthenticated && user && (
          <p
            style={{
              display: "inline-block",
              padding: "8px 14px",
              borderRadius: "8px",
              background: "var(--surface-secondary)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginBottom: "24px",
            }}
          >
            Signed in as <strong>{user.email}</strong> (Account role:{" "}
            <strong>{roleLabel}</strong>)
          </p>
        )}

        {/* Allow the user to return to their own dashboard or switch accounts. */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: "12px",
            flexWrap: "wrap",
            marginTop: "6px",
          }}
        >
          {isAuthenticated && user ? (
            <>
              <Link
                to={dashboardPath}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  background: "var(--brand-600)",
                  color: "#ffffff",
                  fontWeight: 600,
                  fontSize: "13px",
                }}
              >
                <ArrowLeft size={16} />
                Go to {roleLabel} Dashboard
              </Link>

              <button
                type="button"
                onClick={handleSwitchAccount}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  background: "#ffffff",
                  color: "var(--text-primary)",
                  border: "1px solid var(--border-strong)",
                  fontWeight: 600,
                  fontSize: "13px",
                }}
              >
                <LogOut size={16} />
                Sign out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 18px",
                borderRadius: "8px",
                background: "var(--brand-600)",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: "13px",
              }}
            >
              Return to Login
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}

export default Unauthorized;
