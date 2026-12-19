require("./dbSetup");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../app");
const User = require("../models/User");
const Ticket = require("../models/Ticket");

describe("CampusFix Ticket Visibility API", () => {
  let reporter;
  let anotherReporter;
  let technician;
  let admin;

  let reporterToken;
  let anotherReporterToken;
  let technicianToken;
  let adminToken;

  let communityTicket;
  let restrictedTicket;
  let anotherRestrictedTicket;
  let assignedTicket;
  let unassignedTicket;

  const createToken = (user) =>
    jwt.sign(
      { userId: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

  beforeEach(async () => {
    reporter = await User.create({
      name: "Reporter One",
      email: "reporter1@test.com",
      passwordHash: "test-hash",
      role: "reporter",
    });

    anotherReporter = await User.create({
      name: "Reporter Two",
      email: "reporter2@test.com",
      passwordHash: "test-hash",
      role: "reporter",
    });

    technician = await User.create({
      name: "Technician",
      email: "technician@test.com",
      passwordHash: "test-hash",
      role: "technician",
    });

    admin = await User.create({
      name: "Admin",
      email: "admin@test.com",
      passwordHash: "test-hash",
      role: "admin",
    });

    reporterToken = createToken(reporter);
    anotherReporterToken = createToken(anotherReporter);
    technicianToken = createToken(technician);
    adminToken = createToken(admin);

    const createTicket = (data) =>
      Ticket.create({
        title: "Test campus issue",
        description: "A test complaint for visibility checking.",
        category: "infrastructure",
        building: "Test Building",
        room: "101",
        reportedBy: reporter._id,
        ...data,
      });

    communityTicket = await createTicket({
      visibility: "community",
    });

    restrictedTicket = await createTicket({
      title: "Reporter's private complaint",
      visibility: "restricted",
    });

    anotherRestrictedTicket = await createTicket({
      title: "Another user's private complaint",
      visibility: "restricted",
      reportedBy: anotherReporter._id,
    });

    assignedTicket = await createTicket({
      title: "Assigned technician complaint",
      visibility: "community",
      assignedTo: technician._id,
    });

    unassignedTicket = await createTicket({
      title: "Unassigned technician complaint",
      visibility: "community",
    });
  });

  test("Reporter should see community and own restricted tickets only", async () => {
    const response = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${reporterToken}`);

    const ids = response.body.tickets.map((ticket) => ticket._id);

    expect(response.statusCode).toBe(200);
    expect(ids).toContain(communityTicket._id.toString());
    expect(ids).toContain(restrictedTicket._id.toString());
    expect(ids).not.toContain(anotherRestrictedTicket._id.toString());
  });

  test("Reporter should not access another user's restricted ticket", async () => {
    const response = await request(app)
      .get(`/api/tickets/${anotherRestrictedTicket._id}`)
      .set("Authorization", `Bearer ${reporterToken}`);

    expect(response.statusCode).toBe(404);
  });

  test("Reporter should access their own restricted ticket", async () => {
    const response = await request(app)
      .get(`/api/tickets/${restrictedTicket._id}`)
      .set("Authorization", `Bearer ${reporterToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.ticket._id).toBe(restrictedTicket._id.toString());
  });

  test("Technician should see assigned tickets only", async () => {
    const response = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${technicianToken}`);

    const ids = response.body.tickets.map((ticket) => ticket._id);

    expect(response.statusCode).toBe(200);
    expect(ids).toContain(assignedTicket._id.toString());
    expect(ids).not.toContain(communityTicket._id.toString());
    expect(ids).not.toContain(unassignedTicket._id.toString());
  });

  test("Technician should not access an unassigned ticket", async () => {
    const response = await request(app)
      .get(`/api/tickets/${unassignedTicket._id}`)
      .set("Authorization", `Bearer ${technicianToken}`);

    expect(response.statusCode).toBe(404);
  });

  test("Technician should access their assigned ticket", async () => {
    const response = await request(app)
      .get(`/api/tickets/${assignedTicket._id}`)
      .set("Authorization", `Bearer ${technicianToken}`);

    expect(response.statusCode).toBe(200);
  });

  test("Admin should see all tickets", async () => {
    const response = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.count).toBe(5);
  });

  test("Unauthenticated user should not see tickets", async () => {
    const response = await request(app).get("/api/tickets");

    expect(response.statusCode).toBe(401);
  });
});
