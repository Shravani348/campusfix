const mongoose = require("mongoose");

const Ticket = require("../models/Ticket");
const Vote = require("../models/Vote");
const ActivityLog = require("../models/ActivityLog");

const {
  calculateRiskScore,
} = require("../services/riskScoring");

// Allow a user to support an existing community complaint.
const voteForTicket = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate the ticket ID before querying MongoDB.
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID",
      });
    }

    const ticket = await Ticket.findById(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    // Restricted complaints cannot receive community votes.
    if (ticket.visibility !== "community") {
      return res.status(403).json({
        success: false,
        message: "You cannot vote on a restricted complaint",
      });
    }

    // A reporter cannot vote for their own complaint.
    if (ticket.reportedBy.toString() === req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You cannot vote for your own complaint",
      });
    }

    // Create a vote; the unique index prevents duplicate votes.
    await Vote.create({
      ticketId: ticket._id,
      userId: req.user.id,
    });

    // Count all votes received by this complaint.
    const newVotesCount = await Vote.countDocuments({
      ticketId: ticket._id,
    });

    // Recalculate all five risk factors consistently.
    const risk = await calculateRiskScore({
      title: ticket.title,
      description: ticket.description,
      category: ticket.category,
      building: ticket.building,
      room: ticket.room,
      assetType: ticket.assetType,
      votesCount: newVotesCount,
      createdAt: ticket.createdAt,
      excludeId: ticket._id,
    });

    // Save the updated vote count, score and priority.
    ticket.votesCount = newVotesCount;
    ticket.riskScore = risk.riskScore;
    ticket.priority = risk.priority;
    ticket.scoreBreakdown = risk.scoreBreakdown;

    await ticket.save();

    // Keep an audit record of the vote.
    await ActivityLog.create({
      ticketId: ticket._id,
      action: "TICKET_VOTED",
      performedBy: req.user.id,
      details: "A user supported this complaint.",
    });

    return res.status(200).json({
      success: true,
      message: "Vote recorded successfully",
      votesCount: ticket.votesCount,
      riskScore: ticket.riskScore,
      priority: ticket.priority,
      scoreBreakdown: ticket.scoreBreakdown,
    });
  } catch (error) {
    // MongoDB error 11000 means the unique vote already exists.
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already voted for this complaint",
      });
    }

    console.error("Vote error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to record vote",
    });
  }
};

module.exports = { voteForTicket };
