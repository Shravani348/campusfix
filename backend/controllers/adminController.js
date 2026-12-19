const Ticket = require("../models/Ticket");

// Provide complaint statistics for the admin dashboard.
const getAnalytics = async (req, res) => {
  try {
    // Run independent database queries together.
    const [
      totalTickets,
      statusDistribution,
      categoryDistribution,
      highRiskTickets,
    ] = await Promise.all([
      Ticket.countDocuments(),

      Ticket.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),

      Ticket.aggregate([
        {
          $group: {
            _id: "$category",
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),

      Ticket.find()
        .select("title category building room status riskScore priority")
        .sort({ riskScore: -1, createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      analytics: {
        totalTickets,
        statusDistribution,
        categoryDistribution,
        highRiskTickets,
      },
    });
  } catch (error) {
    console.error("Analytics error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch analytics",
    });
  }
};

module.exports = { getAnalytics };
