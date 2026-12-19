const mongoose = require("mongoose");

// Record important actions performed on tickets.
const activityLogSchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Ticket",
    required: true,
  },

  action: {
    type: String,
    required: true,
    trim: true,
  },

  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  details: {
    type: String,
    default: "",
    trim: true,
  },
}, {
  timestamps: true,
});

// Export the ActivityLog model.
module.exports = mongoose.model("ActivityLog", activityLogSchema);
