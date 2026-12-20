require("./dbSetup");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../app");

describe("CampusFix Admin Analytics API", () => {
  let adminToken;
  let reporterToken;

  beforeEach(async () => {
    const User = require("../models/User");

    const admin = await User.create({
      name: "Admin",
      email: "admin@test.com",
      passwordHash: "test-hash",
      role: "admin"
    });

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

    await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${reporterToken}`)
      .send({
        title: "Electrical sparks near exposed wire",
        description: "Dangerous electrical sparks near an exposed wire.",
        category: "safety",
        building: "Analytics Test Building",
        room: "204",
        visibility: "community"
      });
  });

  test("Admin should receive ticket analytics", async () => {
    const response = await request(app)
      .get("/api/admin/analytics")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.analytics.totalTickets).toBe(1);
    expect(response.body.analytics.statusDistribution).toBeDefined();
    expect(response.body.analytics.categoryDistribution).toBeDefined();
    expect(response.body.analytics.highRiskTickets).toBeDefined();
    expect(response.body.analytics.highRiskTickets[0].votesCount).toBe(0);
    expect(response.body.analytics.highRiskTickets[0].scoreBreakdown).toBeDefined();
  });

  test("Reporter should not access admin analytics", async () => {
    const response = await request(app)
      .get("/api/admin/analytics")
      .set("Authorization", `Bearer ${reporterToken}`);

    expect(response.statusCode).toBe(403);
  });

  test("Admin should receive only users with technician role and no password hashes", async () => {
    const User = require("../models/User");

    await User.create({
      name: "Real Technician",
      email: "realtech@test.com",
      passwordHash: "secret-hash-123",
      role: "technician",
      designation: "maintenance",
    });

    await User.create({
      name: "Reporter Pretending",
      email: "fake@test.com",
      passwordHash: "secret-hash-456",
      role: "reporter",
      designation: "Technician",
    });

    const response = await request(app)
      .get("/api/admin/technicians")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.count).toBe(1);
    expect(response.body.technicians[0].name).toBe("Real Technician");
    expect(response.body.technicians[0].role).toBe("technician");
    expect(response.body.technicians[0].passwordHash).toBeUndefined();
    expect(response.body.technicians[0].activeCount).toBe(0);
  });

  test("Reporter and technician should not access admin technicians endpoint", async () => {
    const User = require("../models/User");
    const tech = await User.create({
      name: "Tech User",
      email: "techuser@test.com",
      passwordHash: "test-hash",
      role: "technician",
    });

    const techToken = jwt.sign(
      { userId: tech._id.toString(), role: "technician" },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const reporterResponse = await request(app)
      .get("/api/admin/technicians")
      .set("Authorization", `Bearer ${reporterToken}`);
    expect(reporterResponse.statusCode).toBe(403);

    const techResponse = await request(app)
      .get("/api/admin/technicians")
      .set("Authorization", `Bearer ${techToken}`);
    expect(techResponse.statusCode).toBe(403);
  });
});
