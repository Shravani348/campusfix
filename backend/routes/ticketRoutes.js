const express = require("express");
const { body } = require("express-validator");

const {
  createTicket,
  getTickets,
  getTicketById,
} = require("../controllers/ticketController");

const {
  findSimilarTickets,
} = require("../services/duplicateDetection");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const validateRequest = require("../middleware/validateRequest");

const { assignTicket } = require("../controllers/assignmentController");
const { updateTicketStatus } = require("../controllers/statusController");
const {
  confirmTicketResolution,
} = require("../controllers/confirmationController");

const router = express.Router();

router.use(protect);

// Check for similar complaints.
router.post(
  "/suggest",
  [
    body("title").trim().notEmpty().withMessage("Title is required"),
    body("description").trim().notEmpty().withMessage("Description is required"),
    body("building").trim().notEmpty().withMessage("Building is required"),
    body("room").optional().trim().isLength({ max: 50 }),
    body("assetType").optional().trim().isLength({ max: 100 }),
    body("issueType").optional().trim().isLength({ max: 100 }),
  ],
  validateRequest,
  async (req, res) => {
    try {
      const matches = await findSimilarTickets(req.body);

      return res.status(200).json({
        success: true,
        duplicateDetected: matches.length > 0,
        count: matches.length,
        matches,
      });
    } catch (error) {
      console.error("Duplicate suggestion error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to check similar complaints",
      });
    }
  }
);

// Create a ticket.
router.post(
  "/",
  [
    body("title")
      .trim()
      .notEmpty()
      .withMessage("Title is required")
      .isLength({ max: 120 })
      .withMessage("Title cannot exceed 120 characters"),

    body("description")
      .trim()
      .notEmpty()
      .withMessage("Description is required")
      .isLength({ max: 2000 })
      .withMessage("Description cannot exceed 2000 characters"),

    body("category")
      .isIn([
        "electrical",
        "plumbing",
        "cleanliness",
        "infrastructure",
        "network",
        "safety",
        "other",
      ])
      .withMessage("Invalid ticket category"),

    body("building").trim().notEmpty().withMessage("Building is required"),
    body("room").optional().trim().isLength({ max: 50 }),
    body("assetType").optional().trim().isLength({ max: 100 }),
    body("issueType").optional().trim().isLength({ max: 100 }),

    body("visibility")
      .optional()
      .isIn(["community", "restricted"])
      .withMessage("Invalid ticket visibility"),
  ],
  validateRequest,
  createTicket
);

// List tickets visible to the logged-in user.
router.get("/", getTickets);

// Get one ticket with role-based access control.
router.get("/:id", getTicketById);

// Only admins can assign tickets.
router.patch("/:id/assign", authorizeRoles("admin"), assignTicket);

// Only technicians can update ticket progress.
router.patch(
  "/:id/status",
  authorizeRoles("technician"),
  updateTicketStatus
);

// Only reporters can confirm their own resolved tickets.
router.patch(
  "/:id/confirm",
  authorizeRoles("reporter"),
  confirmTicketResolution
);

module.exports = router;
