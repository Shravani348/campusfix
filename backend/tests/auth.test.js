require("./dbSetup");

const request = require("supertest");
const app = require("../app");

describe("CampusFix Authentication API", () => {
  test("POST /api/auth/register should register a new user", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Student",
        email: "student@test.com",
        password: "Student@12345"
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.token).toBeDefined();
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
});


