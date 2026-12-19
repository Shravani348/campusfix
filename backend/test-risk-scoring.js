require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");

const {
  calculateRiskScore,
} = require("./services/riskScoring");

const scenarios = [
  {
    name: "Normal classroom complaint",
    input: {
      title: "Classroom fan not working",
      description: "The ceiling fan stopped working.",
      category: "electrical",
      building: "Main Building",
      room: "204",
      votesCount: 0,
    },
  },
  {
    name: "High safety complaint",
    input: {
      title: "Electrical sparks",
      description: "Electrical sparks coming from an exposed wire.",
      category: "safety",
      building: "Main Building",
      room: "204",
      votesCount: 5,
    },
  },
  {
    name: "Critical emergency",
    input: {
      title: "Person trapped in lift",
      description: "A student is trapped inside the lift.",
      category: "safety",
      building: "Main Building",
      room: "Lift",
      votesCount: 10,
    },
  },
];

const runTests = async () => {
  try {
    // Connect to MongoDB before querying recurrence.
    await connectDB();

    for (const scenario of scenarios) {
      const result = await calculateRiskScore(scenario.input);

      console.log("\nScenario:", scenario.name);
      console.log(JSON.stringify(result, null, 2));
    }
  } finally {
    // Close the test database connection.
    await mongoose.disconnect();
  }
};

runTests().catch((error) => {
  console.error("Risk scoring test failed:", error.message);
  process.exitCode = 1;
});
