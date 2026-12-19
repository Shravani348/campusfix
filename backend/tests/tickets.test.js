require("./dbSetup");

const request = require("supertest");
const app = require("../app");

describe("CampusFix Ticket API", () => {
  let token;

  beforeEach(async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Ticket Tester",
        email: "ticket@test.com",
        password: "Ticket@12345"
      });

    token = response.body.token;
  });

  test("POST /api/tickets should create a new complaint", async () => {
    const response = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Classroom fan not working",
        description: "The ceiling fan in the classroom is not working.",
        category: "electrical",
        building: "Test Building",
        room: "101",
        visibility: "community"
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.ticket.title).toBe("Classroom fan not working");
    expect(response.body.ticket.riskScore).toBeDefined();
  });

  test("POST /api/tickets should reject a duplicate complaint", async () => {
    const complaint = {
      title: "Water leakage in classroom",
      description: "Water is leaking continuously from the classroom ceiling.",
      category: "plumbing",
      building: "Test Building",
      room: "102",
      visibility: "community"
    };

    await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${token}`)
      .send(complaint);

    const response = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${token}`)
      .send(complaint);

    expect(response.statusCode).toBe(409);
    expect(response.body.duplicateDetected).toBe(true);
  });
});
