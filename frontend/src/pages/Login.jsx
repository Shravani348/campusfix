import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import {
  getDashboardPathByRole,
  isPathAllowedForRole,
} from "../utils/auth.js";

function Login() {
  const { login, isAuthenticated, user, loading: authLoading, sessionExpired, clearSessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Store the login form values.
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  // Track loading and error states.
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Redirect already authenticated users to their dashboard.
  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.role) {
      navigate(getDashboardPathByRole(user.role), { replace: true });
    }
  }, [authLoading, isAuthenticated, user, navigate]);

  // Update form fields when the user types.
  const handleChange = (event) => {
    const { name, value } = event.target;

    if (sessionExpired) {
      clearSessionExpired();
    }

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Authenticate the user through the backend.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await login(formData);
      const role = response.user.role;
      const defaultDestination = getDashboardPathByRole(role);
      const requestedPath = location.state?.from?.pathname;

      // Only return to the previously requested path if this role is allowed to access it.
      const destination =
        requestedPath && isPathAllowedForRole(requestedPath, role)
          ? requestedPath
          : defaultDestination;

      navigate(destination, { replace: true });
    } catch (err) {
      // Display a safe authentication error.
      setError(
        err.response?.data?.message || "Unable to sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-container">
      <section className="surface" style={{ maxWidth: "440px", margin: "60px auto", padding: "32px" }}>
        {/* Page heading and introduction. */}
        <h1>Welcome back</h1>
        <p className="muted">Sign in to continue to CampusFix.</p>

        {/* Display session-expired notice when redirected after a 401. */}
        {sessionExpired && !error && (
          <p
            role="status"
            style={{
              padding: "10px 12px",
              borderRadius: "8px",
              background: "var(--warning-bg)",
              color: "var(--warning)",
              fontSize: "13px",
              marginBottom: "16px",
            }}
          >
            Your session has expired. Please sign in again.
          </p>
        )}

        {/* Display authentication errors. */}
        {error && (
          <p role="alert" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}

        {/* Login form. */}
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "18px" }}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              autoComplete="email"
              required
              style={{ display: "block", width: "100%", marginTop: "8px", padding: "12px" }}
            />
          </div>

          <div style={{ marginBottom: "22px" }}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              style={{ display: "block", width: "100%", marginTop: "8px", padding: "12px" }}
            />
          </div>

          {/* Submit the credentials to the backend. */}
          <button
            type="submit"
            disabled={loading}
            style={{ width: "100%", padding: "12px" }}
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        {/* Link to account registration. */}
        <p style={{ marginTop: "24px", textAlign: "center" }}>
          Don't have an account? <Link to="/register">Create one</Link>
        </p>
      </section>
    </main>
  );
}

export default Login;
