require("./dbSetup");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../app");
const User = require("../models/User");

describe("CampusFix Authentication API", () => {
  test("POST /api/auth/register should register a new user as reporter even with Technician designation", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Student",
        email: "student@test.com",
        password: "Student@12345",
        designation: "Technician",
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.token).toBeDefined();
    expect(response.body.user.role).toBe("reporter");
    expect(response.body.user.designation).toBe("Technician");
  });

  test("POST /api/auth/login should reject an incorrect password", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "unknown@test.com",
        password: "WrongPassword123"
      });

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("GET /api/auth/me should return authenticated technician profile and role", async () => {
    const technician = await User.create({
      name: "Campus Technician",
      email: "tech@test.com",
      passwordHash: "test-hash",
      role: "technician",
      designation: "technician",
    });

    const token = jwt.sign(
      { userId: technician._id.toString(), role: technician.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.user.role).toBe("technician");
    expect(response.body.user.id).toBe(technician._id.toString());
    expect(response.body.user.passwordHash).toBeUndefined();
  });

  test("GET /api/auth/me should reject missing or expired tokens", async () => {
    const missingResponse = await request(app).get("/api/auth/me");
    expect(missingResponse.statusCode).toBe(401);

    const expiredToken = jwt.sign(
      { userId: "507f1f77bcf86cd799439011", role: "technician" },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );

    const expiredResponse = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);

    expect(expiredResponse.statusCode).toBe(401);
    expect(expiredResponse.body.success).toBe(false);
  });
});


