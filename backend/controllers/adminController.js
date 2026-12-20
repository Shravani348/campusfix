const Ticket = require("../models/Ticket");
const User = require("../models/User");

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
        .select("title category building room status riskScore priority votesCount scoreBreakdown")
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

// Return users whose actual database role is "technician", with ticket workload counts.
const getTechnicians = async (req, res) => {
  try {
    const [technicians, workload] = await Promise.all([
      User.find({ role: "technician" })
        .select("name email designation role createdAt")
        .sort({ name: 1 })
        .lean(),

      Ticket.aggregate([
        { $match: { assignedTo: { $ne: null } } },
        {
          $group: {
            _id: { technicianId: "$assignedTo", status: "$status" },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    // Map workload counts per technician ID without exposing sensitive fields.
    const countsByTechnician = new Map();
    for (const entry of workload) {
      const techId = entry._id.technicianId.toString();
      if (!countsByTechnician.has(techId)) {
        countsByTechnician.set(techId, {
          assignedCount: 0,
          inProgressCount: 0,
          resolvedCount: 0,
          closedCount: 0,
        });
      }

      const counts = countsByTechnician.get(techId);
      const status = entry._id.status;
      if (status === "assigned") counts.assignedCount += entry.count;
      if (status === "in_progress") counts.inProgressCount += entry.count;
      if (status === "resolved") counts.resolvedCount += entry.count;
      if (status === "closed") counts.closedCount += entry.count;
    }

    const formattedTechnicians = technicians.map((tech) => {
      const counts = countsByTechnician.get(tech._id.toString()) || {
        assignedCount: 0,
        inProgressCount: 0,
        resolvedCount: 0,
        closedCount: 0,
      };

      return {
        id: tech._id,
        name: tech.name,
        email: tech.email,
        designation: tech.designation,
        role: tech.role,
        createdAt: tech.createdAt,
        ...counts,
        activeCount: counts.assignedCount + counts.inProgressCount,
      };
    });

    return res.status(200).json({
      success: true,
      count: formattedTechnicians.length,
      technicians: formattedTechnicians,
    });
  } catch (error) {
    console.error("Get technicians error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch technicians",
    });
  }
};

module.exports = { getAnalytics, getTechnicians };
