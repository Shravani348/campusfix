const express = require("express");
const router = express.Router();

const { voteForTicket } = require("../controllers/voteController");

// Protect all voting routes.
const { protect } = require("../middleware/authMiddleware");

router.use(protect);

// Support an existing complaint.
router.post("/:id/vote", voteForTicket);

module.exports = router;
