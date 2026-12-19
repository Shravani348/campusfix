
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const app = express();

// Add basic security headers.
app.use(helmet());

// Allow frontend requests.
app.use(cors());

// Parse JSON request bodies.
app.use(express.json({ limit: "10kb" }));

// Log incoming requests.
app.use(morgan("dev"));

// Health check endpoint.
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CampusFix API is running",
  });
});

// Authentication endpoints.
app.use("/api/auth", require("./routes/authRoutes"));

// Ticket management endpoints.
app.use("/api/tickets", require("./routes/ticketRoutes"));

app.use("/api/votes", require("./routes/voteRoutes"));

app.use("/api/admin", require("./routes/adminRoutes"));

// 404 handler for unmatched routes.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Not found",
  });
});

// Global error handler.
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const status = err.status || 500;
  console.error(err);

  const message =
    status >= 500 && process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message || "Internal server error";

  res.status(status).json({
    success: false,
    message,
  });
});

module.exports = app;
