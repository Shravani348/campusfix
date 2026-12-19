import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// Registration creates a new reporter account.
function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  // Store registration form values.
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    designation: "student",
  });

  // Track form submission and errors.
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Update form values when the user types.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Register the new user through the backend.
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await register(formData);

      // Open the reporter dashboard after registration.
      if (response.user.role === "reporter") {
        navigate("/reporter", { replace: true });
      } else {
        navigate("/login", { replace: true });
      }
    } catch (err) {
      // Display a safe registration error.
      setError(
        err.response?.data?.message ||
        "Unable to create your account. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-container">
      <section
        className="surface"
        style={{
          maxWidth: "480px",
          margin: "40px auto",
          padding: "32px",
        }}
      >
        {/* Registration heading. */}
        <h1>Create your account</h1>
        <p className="muted">
          Join CampusFix to report and track campus issues.
        </p>

        {/* Display registration errors. */}
        {error && (
          <p role="alert" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}

        {/* Registration form. */}
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "18px" }}>
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter your full name"
              autoComplete="name"
              required
              style={{
                display: "block",
                width: "100%",
                marginTop: "8px",
                padding: "12px",
              }}
            />
          </div>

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
              style={{
                display: "block",
                width: "100%",
                marginTop: "8px",
                padding: "12px",
              }}
            />
          </div>

          <div style={{ marginBottom: "18px" }}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              minLength={8}
              required
              style={{
                display: "block",
                width: "100%",
                marginTop: "8px",
                padding: "12px",
              }}
            />
          </div>

          {/* Allow an optional designation. */}
          <div style={{ marginBottom: "22px" }}>
            <label htmlFor="designation">Designation</label>
            <input
              id="designation"
              name="designation"
              type="text"
              value={formData.designation}
              onChange={handleChange}
              placeholder="Student"
              maxLength={50}
              style={{
                display: "block",
                width: "100%",
                marginTop: "8px",
                padding: "12px",
              }}
            />
          </div>

          {/* Submit registration details. */}
          <button
            type="submit"
            disabled={loading}
            style={{ width: "100%", padding: "12px" }}
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        {/* Link to existing-user login. */}
        <p style={{ marginTop: "24px", textAlign: "center" }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}

export default Register;