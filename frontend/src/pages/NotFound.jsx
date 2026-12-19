import { Link } from "react-router-dom";

// Handle routes that do not exist.
function NotFound() {
  return (
    <main className="page-container">
      <section
        className="surface"
        style={{
          maxWidth: "520px",
          margin: "100px auto",
          padding: "40px",
          textAlign: "center",
        }}
      >
        {/* Display the missing-page message. */}
        <h1>404 - Page Not Found</h1>

        <p className="muted">
          Sorry, the page you're looking for doesn't exist.
        </p>

        {/* Return the user to the login page. */}
        <Link to="/login">Go to Login</Link>
      </section>
    </main>
  );
}

export default NotFound;