require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

const createTestUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const accounts = [
      {
        name: "CampusFix Admin",
        email: "campusfix.admin@example.com",
        password: "Admin@CampusFix123",
        role: "admin",
        designation: "administrator",
      },
      {
        name: "CampusFix Technician",
        email: "campusfix.technician@example.com",
        password: "Tech@CampusFix123",
        role: "technician",
        designation: "technician",
      },
    ];

    for (const account of accounts) {
      const passwordHash = await bcrypt.hash(account.password, 12);

      await User.findOneAndUpdate(
        { email: account.email },
        {
          name: account.name,
          email: account.email,
          passwordHash,
          role: account.role,
          designation: account.designation,
        },
        { upsert: true, returnDocument: "after", runValidators: true }
      );

      console.log(`${account.role} account ready: ${account.email}`);
    }
  } catch (error) {
    console.error("Test account setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

createTestUsers();

