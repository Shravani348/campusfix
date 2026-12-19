const request = require("supertest");
const app = require("../app");

describe("CampusFix API Health Check", () => {
  test("GET /api/health should return API status", async () => {
    const response = await request(app).get("/api/health");

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("CampusFix API is running");
  });
});
