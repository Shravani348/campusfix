const mongoose = require("mongoose");

const Ticket = require("../models/Ticket");
const User = require("../models/User");
const ActivityLog = require("../models/ActivityLog");

// Assign a complaint to a technician.
const assignTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { technicianId } = req.body;

    // Validate both MongoDB IDs.
    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(technicianId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket or technician ID",
      });
    }

    const ticket = await Ticket.findById(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    const technician = await User.findOne({
      _id: technicianId,
      role: "technician",
    });

    if (!technician) {
      return res.status(404).json({
        success: false,
        message: "Technician not found",
      });
    }

    if (["resolved", "closed"].includes(ticket.status)) {
      return res.status(400).json({
        success: false,
        message: "Resolved or closed tickets cannot be assigned",
      });
    }

    // Assign the technician and update the ticket status.
    ticket.assignedTo = technician._id;
    ticket.status = "assigned";

    await ticket.save();

    // Record the assignment for auditing.
    await ActivityLog.create({
      ticketId: ticket._id,
      action: "TICKET_ASSIGNED",
      performedBy: req.user.id,
      details: `Ticket assigned to ${technician.name}.`,
    });

    return res.status(200).json({
      success: true,
      message: "Ticket assigned successfully",
      ticket: {
        id: ticket._id,
        title: ticket.title,
        status: ticket.status,
        assignedTo: {
          id: technician._id,
          name: technician.name,
        },
      },
    });
  } catch (error) {
    console.error("Assignment error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to assign ticket",
    });
  }
};

module.exports = { assignTicket };
