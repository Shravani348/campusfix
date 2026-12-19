const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const { getAnalytics, getTechnicians } = require("../controllers/adminController");

// Protect the complete admin API.
router.use(protect);
router.use(authorizeRoles("admin"));

// Get campus complaint statistics.
router.get("/analytics", getAnalytics);

// Get available technicians (role: "technician") with workload counts.
router.get("/technicians", getTechnicians);

module.exports = router;
