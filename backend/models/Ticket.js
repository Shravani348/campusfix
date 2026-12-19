const mongoose = require("mongoose");

// Define the structure of a campus issue ticket.
const ticketSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
  },

  description: {
    type: String,
    required: true,
    trim: true,
  },

  // AI can suggest this category.
  category: {
    type: String,
    enum: ["electrical", "plumbing", "cleanliness", "infrastructure", "network", "safety", "other"],
    default: "other",
  },

  building: {
    type: String,
    required: true,
    trim: true,
  },

  room: {
    type: String,
    trim: true,
    default: "",
  },

  assetType: {
    type: String,
    trim: true,
    default: "",
  },

  issueType: {
    type: String,
    trim: true,
    default: "",
  },

  // Community issues can be seen and voted on by users.
  visibility: {
    type: String,
    enum: ["community", "restricted"],
    default: "community",
  },

  status: {
    type: String,
    enum: ["open", "assigned", "in_progress", "resolved", "closed"],
    default: "open",
  },

  priority: {
    type: String,
    enum: ["low", "medium", "high", "critical"],
    default: "low",
  },

  riskScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },

  // Store individual risk factors for transparency.
  scoreBreakdown: {
    safety: { type: Number, default: 0 },
    votes: { type: Number, default: 0 },
    age: { type: Number, default: 0 },
    location: { type: Number, default: 0 },
    recurrence: { type: Number, default: 0 },
  },

  votesCount: {
    type: Number,
    default: 0,
    min: 0,
  },

  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },

  resolvedAt: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true,
});

// Indexes help retrieve tickets efficiently.
ticketSchema.index({ status: 1, riskScore: -1 });
ticketSchema.index({ building: 1, room: 1 });

module.exports = mongoose.model("Ticket", ticketSchema);
