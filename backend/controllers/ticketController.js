const Ticket = require("../models/Ticket");
const Vote = require("../models/Vote");
const ActivityLog = require("../models/ActivityLog");

const {
  findSimilarTickets,
} = require("../services/duplicateDetection");

const {
  calculateRiskScore,
} = require("../services/riskScoring");

// Create a new campus issue.
const createTicket = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      building,
      room,
      assetType,
      issueType,
      visibility,
    } = req.body;

    const duplicates = visibility === "restricted"
      ? []
      : await findSimilarTickets({
          title,
          description,
          building,
          room,
          assetType,
          issueType,
        });

    if (duplicates.length > 0) {
      return res.status(409).json({
        success: false,
        duplicateDetected: true,
        message: "Similar complaints already exist. Consider supporting an existing ticket.",
        matches: duplicates,
      });
    }

    const risk = await calculateRiskScore({
      title,
      description,
      category: category || "other",
      votesCount: 0,
      createdAt: new Date(),
    });

    const ticket = await Ticket.create({
      title,
      description,
      category,
      building,
      room,
      assetType,
      issueType,
      visibility: visibility || "community",
      reportedBy: req.user.id,
      riskScore: risk.riskScore,
      priority: risk.priority,
      scoreBreakdown: risk.scoreBreakdown,
    });

    await ActivityLog.create({
      ticketId: ticket._id,
      action: "TICKET_CREATED",
      performedBy: req.user.id,
      details: `Ticket "${ticket.title}" was created.`,
    });

    return res.status(201).json({
      success: true,
      message: "Ticket created successfully",
      ticket,
    });
  } catch (error) {
    console.error("Create ticket error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create ticket",
    });
  }
};

// Build the database filter according to the user's role.
const getVisibilityFilter = (user) => {
  if (user.role === "admin") {
    return {};
  }

  if (user.role === "technician") {
    return { assignedTo: user.id };
  }

  return {
    $or: [
      { visibility: "community" },
      { reportedBy: user.id, visibility: "restricted" },
    ],
  };
};

// List tickets visible to the logged-in user.
const getTickets = async (req, res) => {
  try {
    const filter = getVisibilityFilter(req.user);

    const validStatuses = ["open", "assigned", "in_progress", "resolved", "closed"];
    if (req.query.status && validStatuses.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const validCategories = [
      "electrical",
      "plumbing",
      "cleanliness",
      "infrastructure",
      "network",
      "safety",
      "other",
    ];
    if (req.query.category && validCategories.includes(req.query.category)) {
      filter.category = req.query.category;
    }

    const validPriorities = ["low", "medium", "high", "critical"];
    if (req.query.priority && validPriorities.includes(req.query.priority)) {
      filter.priority = req.query.priority;
    }

    const tickets = await Ticket.find(filter)
      .populate("reportedBy", "name designation")
      .populate("assignedTo", "name designation")
      .sort({ riskScore: -1, createdAt: -1 })
      .lean();

    const ticketIds = tickets.map((ticket) => ticket._id);
    const userVotes = ticketIds.length > 0
      ? await Vote.find({
          userId: req.user.id,
          ticketId: { $in: ticketIds },
        })
          .select("ticketId")
          .lean()
      : [];

    const votedTicketIds = new Set(
      userVotes.map((vote) => vote.ticketId.toString())
    );

    const ticketsWithVoteState = tickets.map((ticket) => ({
      ...ticket,
      hasVoted: votedTicketIds.has(ticket._id.toString()),
    }));

    return res.status(200).json({
      success: true,
      count: ticketsWithVoteState.length,
      tickets: ticketsWithVoteState,
    });
  } catch (error) {
    console.error("Get tickets error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch tickets",
    });
  }
};

// Get one ticket only if the logged-in user is allowed to see it.
const getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate("reportedBy", "name designation")
      .populate("assignedTo", "name designation");

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    const isAdmin = req.user.role === "admin";

    const isAssignedTechnician =
      req.user.role === "technician" &&
      ticket.assignedTo &&
      ticket.assignedTo._id.toString() === req.user.id;

    const isCommunityReporter =
      req.user.role === "reporter" &&
      ticket.visibility === "community";

    const isOwnerOfRestrictedTicket =
      req.user.role === "reporter" &&
      ticket.visibility === "restricted" &&
      ticket.reportedBy &&
      ticket.reportedBy._id.toString() === req.user.id;

    if (
      !isAdmin &&
      !isAssignedTechnician &&
      !isCommunityReporter &&
      !isOwnerOfRestrictedTicket
    ) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    const hasVoted = Boolean(
      await Vote.exists({
        ticketId: ticket._id,
        userId: req.user.id,
      })
    );

    return res.status(200).json({
      success: true,
      ticket: {
        ...ticket.toObject(),
        hasVoted,
      },
    });
  } catch (error) {
    console.error("Get ticket error:", error.message);

    if (error.name === "CastError") {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to fetch ticket",
    });
  }
};

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
};
