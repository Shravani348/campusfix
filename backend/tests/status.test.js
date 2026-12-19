require("./dbSetup");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../app");

describe("CampusFix Technician Status API", () => {
  let adminToken;
  let reporterToken;
  let technicianToken;
  let otherTechnicianToken;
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

    const otherTechnician = await User.create({
      name: "Other Technician",
      email: "other-tech@test.com",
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
    otherTechnicianToken = createToken(otherTechnician);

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
        building: "Status Test Building",
        room: "101",
        visibility: "community"
      });

    ticketId = ticket.body.ticket._id;

    await request(app)
      .patch(`/api/tickets/${ticketId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ technicianId });
  });

  test("Assigned technician should update ticket to in_progress and resolved with timestamp", async () => {
    const progressResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${technicianToken}`)
      .send({ status: "in_progress" });

    expect(progressResponse.statusCode).toBe(200);
    expect(progressResponse.body.ticket.status).toBe("in_progress");

    const resolvedResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${technicianToken}`)
      .send({ status: "resolved" });

    expect(resolvedResponse.statusCode).toBe(200);
    expect(resolvedResponse.body.ticket.status).toBe("resolved");
    expect(resolvedResponse.body.ticket.resolvedAt).toBeTruthy();
  });

  test("Should reject invalid status transitions and invalid ticket IDs", async () => {
    // Cannot jump directly from assigned to resolved
    const skipResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${technicianToken}`)
      .send({ status: "resolved" });

    expect(skipResponse.statusCode).toBe(400);

    // Cannot pass unsupported status
    const badStatusResponse = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${technicianToken}`)
      .send({ status: "closed" });

    expect(badStatusResponse.statusCode).toBe(400);

    // Invalid ObjectId
    const badIdResponse = await request(app)
      .patch("/api/tickets/not-a-valid-id/status")
      .set("Authorization", `Bearer ${technicianToken}`)
      .send({ status: "in_progress" });

    expect(badIdResponse.statusCode).toBe(400);
  });

  test("Reporter should not be allowed to update technician ticket status", async () => {
    const response = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${reporterToken}`)
      .send({ status: "in_progress" });

    expect(response.statusCode).toBe(403);
  });

  test("Unassigned technician should not update another technician's ticket", async () => {
    const response = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set("Authorization", `Bearer ${otherTechnicianToken}`)
      .send({ status: "in_progress" });

    expect(response.statusCode).toBe(403);
  });
});
