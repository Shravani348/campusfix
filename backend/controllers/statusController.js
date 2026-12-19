const mongoose = require("mongoose");

const Ticket = require("../models/Ticket");
const ActivityLog = require("../models/ActivityLog");

// Allow the assigned technician to update ticket progress.
const updateTicketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID",
      });
    }

    // Only these status updates are supported by this endpoint.
    if (!["in_progress", "resolved"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Use in_progress or resolved.",
      });
    }

    const ticket = await Ticket.findById(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    // Only the technician assigned to this ticket can update it.
    if (
      !ticket.assignedTo ||
      ticket.assignedTo.toString() !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this ticket",
      });
    }

    // Enforce the expected workflow.
    if (
      status === "in_progress" &&
      ticket.status !== "assigned"
    ) {
      return res.status(400).json({
        success: false,
        message: "Only assigned tickets can move to in_progress",
      });
    }

    if (
      status === "resolved" &&
      ticket.status !== "in_progress"
    ) {
      return res.status(400).json({
        success: false,
        message: "Only in-progress tickets can be resolved",
      });
    }

    const previousStatus = ticket.status;

    ticket.status = status;

    if (status === "resolved") {
      ticket.resolvedAt = new Date();
    }

    await ticket.save();

    // Record every status change for auditing.
    await ActivityLog.create({
      ticketId: ticket._id,
      action: "TICKET_STATUS_UPDATED",
      performedBy: req.user.id,
      details: `Ticket status changed from ${previousStatus} to ${status}.`,
    });

    return res.status(200).json({
      success: true,
      message: "Ticket status updated successfully",
      ticket: {
        id: ticket._id,
        title: ticket.title,
        previousStatus,
        status: ticket.status,
        resolvedAt: ticket.resolvedAt,
      },
    });
  } catch (error) {
    console.error("Status update error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to update ticket status",
    });
  }
};

module.exports = { updateTicketStatus };
