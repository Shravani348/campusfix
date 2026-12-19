const mongoose = require("mongoose");

// Store one vote per user for each ticket.
const voteSchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Ticket",
    required: true,
  },

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
}, {
  timestamps: true,
});

// Prevent the same user from voting twice on a ticket.
voteSchema.index({ ticketId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model("Vote", voteSchema);
