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
  });

  test("Reporter should not access admin analytics", async () => {
    const response = await request(app)
      .get("/api/admin/analytics")
      .set("Authorization", `Bearer ${reporterToken}`);

    expect(response.statusCode).toBe(403);
  });
});
