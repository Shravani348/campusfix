const mongoose = require("mongoose");

const Ticket = require("../models/Ticket");
const ActivityLog = require("../models/ActivityLog");

// Let the original reporter confirm that the issue has been fixed.
const confirmTicketResolution = async (req, res) => {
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

    // Only the person who reported the issue can confirm it.
    if (ticket.reportedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Only the original reporter can confirm this resolution",
      });
    }

    // A ticket must be resolved before it can be closed.
    if (ticket.status !== "resolved") {
      return res.status(400).json({
        success: false,
        message: "Only resolved tickets can be confirmed",
      });
    }

    ticket.status = "closed";
    await ticket.save();

    // Keep an audit record of the reporter's confirmation.
    await ActivityLog.create({
      ticketId: ticket._id,
      action: "TICKET_RESOLUTION_CONFIRMED",
      performedBy: req.user.id,
      details: "The original reporter confirmed that the issue was fixed.",
    });

    return res.status(200).json({
      success: true,
      message: "Issue resolution confirmed. Ticket closed successfully.",
      ticket: {
        id: ticket._id,
        title: ticket.title,
        status: ticket.status,
      },
    });
  } catch (error) {
    console.error("Resolution confirmation error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to confirm ticket resolution",
    });
  }
};

module.exports = { confirmTicketResolution };
