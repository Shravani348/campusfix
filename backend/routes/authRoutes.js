const express = require("express");
const { body } = require("express-validator");
const { register, login, getCurrentUser } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

// Return the currently authenticated user's profile and role.
router.get("/me", protect, getCurrentUser);

// Register a new user.
router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Enter a valid email"),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must contain at least 8 characters"),
    body("designation").optional().trim().isLength({ max: 50 }),
  ],
  validateRequest,
  register
);

// Log in an existing user.
router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Enter a valid email"),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  validateRequest,
  login
);

module.exports = router;
