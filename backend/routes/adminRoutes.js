const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const { getAnalytics } = require("../controllers/adminController");

// Protect the complete admin API.
router.use(protect);
router.use(authorizeRoles("admin"));

// Get campus complaint statistics.
router.get("/analytics", getAnalytics);

module.exports = router;
