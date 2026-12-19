require("./dbSetup");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../app");

describe("CampusFix Resolution Confirmation API", () => {
  let adminToken;
  let reporterToken;
  let otherReporterToken;
  let technicianToken;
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

    const createToken = (user) => jwt.sign(
      { userId: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    adminToken = createToken(admin);
    technicianToken = createToken(technician);

    const reporter = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Reporter",
        email: "reporter@test.com",
        password: "Reporter@123"
      });

    const otherReporter = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Other Reporter",
        email: "other-reporter@test.com",
        password: "Reporter@123"
      });

    reporterToken = reporter.body.token;
    otherReporterToken = otherReporter.body.token;

    const ticket = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${reporterToken}`)
      .send({
        title: "Classroom fan not working",
        description: "The ceiling fan is not working.",
        category: "electrical",
        building: "Confirmation Test Building",
        room: "101",
        visibility: "community"
      });

    ticketId = ticket.body.ticket._id;

    await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ technicianId });

    await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${technicianToken}`)
      .send({ status: "in_progress" });

    await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${technicianToken}`)
      .send({ status: "resolved" });
  });

  test("Original reporter should be able to close a resolved ticket and persist it", async () => {
    const Ticket = require("../models/Ticket");
    const ActivityLog = require("../models/ActivityLog");

    const response = await request(app)
      .patch(`/api/tickets/${ticketId}/confirm`)
      .set("Authorization", `Bearer ${reporterToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.ticket.status).toBe("closed");

    const updatedTicket = await Ticket.findById(ticketId).lean();
    expect(updatedTicket.status).toBe("closed");

    const logEntry = await ActivityLog.findOne({
      ticketId,
      action: "TICKET_RESOLUTION_CONFIRMED",
    });
    expect(logEntry).toBeTruthy();

    // Reject duplicate confirmation on an already closed ticket.
    const duplicateResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/confirm`)
      .set("Authorization", `Bearer ${reporterToken}`);
    expect(duplicateResponse.statusCode).toBe(400);
  });

  test("Should not allow confirming non-resolved complaints", async () => {
    const Ticket = require("../models/Ticket");

    for (const status of ["open", "assigned", "in_progress"]) {
      await Ticket.findByIdAndUpdate(ticketId, { status });

      const response = await request(app)
        .patch(`/api/tickets/${ticketId}/confirm`)
        .set("Authorization", `Bearer ${reporterToken}`);

      expect(response.statusCode).toBe(400);
    }
  });

  test("Another reporter should not close someone else's ticket", async () => {
    const response = await request(app)
      .patch(`/api/tickets/${ticketId}/confirm`)
      .set("Authorization", `Bearer ${otherReporterToken}`);

    expect(response.statusCode).toBe(403);
  });
});
