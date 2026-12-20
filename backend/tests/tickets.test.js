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

  test("Should detect reworded duplicate across building spacing/case and Room prefix", async () => {
    const secondReporter = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Second Reporter",
        email: "reporter2@test.com",
        password: "Ticket@12345",
      });

    const secondToken = secondReporter.body.token;

    await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Water leakage in washroom",
        description: "Continuous water leakage from the washbasin pipe. The floor is becoming wet.",
        category: "plumbing",
        building: "Main Building",
        room: "204",
        assetType: "Washbasin",
        issueType: "Water leakage",
        visibility: "community",
      });

    const rewordedComplaint = {
      title: "Washbasin leaking water in bathroom",
      description: "Tap at the washbasin keeps leaking continuously",
      category: "plumbing",
      building: " main building ",
      room: "Room 204",
      assetType: "Washbasin",
      issueType: "Water leakage",
      visibility: "community",
    };

    const suggestResponse = await request(app)
      .post("/api/tickets/suggest")
      .set("Authorization", `Bearer ${secondToken}`)
      .send(rewordedComplaint);

    expect(suggestResponse.statusCode).toBe(200);
    expect(suggestResponse.body.duplicateDetected).toBe(true);
    expect(suggestResponse.body.matches.length).toBe(1);

    const createResponse = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${secondToken}`)
      .send(rewordedComplaint);

    expect(createResponse.statusCode).toBe(409);
    expect(createResponse.body.duplicateDetected).toBe(true);
    expect(createResponse.body.matches.length).toBe(1);
  });

  test("Should not flag an unrelated complaint in the same building and room", async () => {
    const secondReporter = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Second Reporter",
        email: "unrelated@test.com",
        password: "Ticket@12345",
      });

    const secondToken = secondReporter.body.token;

    await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Water leakage in washroom",
        description: "Continuous water leakage from the washbasin pipe. The floor is becoming wet.",
        category: "plumbing",
        building: "Main Building",
        room: "204",
        assetType: "Washbasin",
        issueType: "Water leakage",
        visibility: "community",
      });

    const unrelatedComplaint = {
      title: "Ceiling fan making noise",
      description: "The ceiling fan above the back bench makes a loud rattling sound.",
      category: "electrical",
      building: "Main Building",
      room: "204",
      assetType: "Ceiling Fan",
      issueType: "Equipment Failure",
      visibility: "community",
    };

    const suggestResponse = await request(app)
      .post("/api/tickets/suggest")
      .set("Authorization", `Bearer ${secondToken}`)
      .send(unrelatedComplaint);

    expect(suggestResponse.statusCode).toBe(200);
    expect(suggestResponse.body.duplicateDetected).toBe(false);
    expect(suggestResponse.body.matches).toHaveLength(0);

    const createResponse = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${secondToken}`)
      .send(unrelatedComplaint);

    expect(createResponse.statusCode).toBe(201);
    expect(createResponse.body.success).toBe(true);
  });
});
