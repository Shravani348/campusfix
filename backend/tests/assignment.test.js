require("./dbSetup");

const request = require("supertest");
const app = require("../app");

describe("CampusFix Ticket Assignment API", () => {
  let adminToken;
  let reporterToken;
  let technicianId;
  let ticketId;

  beforeEach(async () => {
    const User = require("../models/User");

    const admin = await User.create({
      name: "Admin",
      email: "admin@test.com",
      passwordHash: "test-hash",
      role: "admin"
    });

    const technician = await User.create({
      name: "Technician",
      email: "technician@test.com",
      passwordHash: "test-hash",
      role: "technician"
    });

    technicianId = technician._id.toString();

    const jwt = require("jsonwebtoken");

    adminToken = jwt.sign(
      { userId: admin._id.toString(), role: "admin" },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const reporter = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Reporter",
        email: "reporter@test.com",
        password: "Reporter@123"
      });

    reporterToken = reporter.body.token;

    const ticket = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${reporterToken}`)
      .send({
        title: "Classroom fan not working",
        description: "The ceiling fan is not working.",
        category: "electrical",
        building: "Assignment Test Building",
        room: "101",
        visibility: "community"
      });

    ticketId = ticket.body.ticket._id;
  });

  test("Admin should be able to assign a ticket to a technician", async () => {
    const response = await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ technicianId });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("Reporter should not be allowed to assign tickets", async () => {
    const response = await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set("Authorization", `Bearer ${reporterToken}`)
      .send({ technicianId });

    expect(response.statusCode).toBe(403);
  });

  test("Assigned ticket should move to assigned status, appear on technician dashboard, and log activity", async () => {
    const jwt = require("jsonwebtoken");
    const ActivityLog = require("../models/ActivityLog");

    const assignResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ technicianId });

    expect(assignResponse.statusCode).toBe(200);
    expect(assignResponse.body.ticket.status).toBe("assigned");
    expect(assignResponse.body.ticket.assignedTo.id).toBe(technicianId);

    const techToken = jwt.sign(
      { userId: technicianId, role: "technician" },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const techTicketsResponse = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${techToken}`);

    expect(techTicketsResponse.statusCode).toBe(200);
    const assignedIds = techTicketsResponse.body.tickets.map((t) => t._id);
    expect(assignedIds).toContain(ticketId);

    const logEntry = await ActivityLog.findOne({
      ticketId,
      action: "TICKET_ASSIGNED",
    });
    expect(logEntry).toBeTruthy();

    // Technician can then move the newly assigned ticket to in_progress
    const statusResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${techToken}`)
      .send({ status: "in_progress" });

    expect(statusResponse.statusCode).toBe(200);
    expect(statusResponse.body.ticket.status).toBe("in_progress");
  });

  test("Should reject assigning resolved/closed tickets or non-technician users", async () => {
    const User = require("../models/User");
    const Ticket = require("../models/Ticket");

    const reporterWithTechDesignation = await User.create({
      name: "Not A Real Tech",
      email: "notrealtech@test.com",
      passwordHash: "test-hash",
      role: "reporter",
      designation: "Technician",
    });

    const badTechResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ technicianId: reporterWithTechDesignation._id.toString() });
    expect(badTechResponse.statusCode).toBe(404);

    await Ticket.findByIdAndUpdate(ticketId, { status: "resolved" });

    const resolvedResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ technicianId });
    expect(resolvedResponse.statusCode).toBe(400);
  });
});

