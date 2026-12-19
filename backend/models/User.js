const mongoose = require("mongoose");

// Define the structure of a CampusFix user.
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },

  // Every user must have a unique email.
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },

  // Store hashed passwords, never plain-text passwords.
  passwordHash: {
    type: String,
    required: true,
  },

  // Control access based on user role.
  role: {
    type: String,
    enum: ["reporter", "technician", "admin"],
    default: "reporter",
  },

  // Student, professor, HOD, etc.
  designation: {
    type: String,
    default: "student",
    trim: true,
  },
}, {
  timestamps: true,
});

// Export the User model.
module.exports = mongoose.model("User", userSchema);
