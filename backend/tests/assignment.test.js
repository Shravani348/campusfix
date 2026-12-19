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
});

