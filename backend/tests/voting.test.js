require("./dbSetup");

const request = require("supertest");
const app = require("../app");

describe("CampusFix Voting API", () => {
  let reporterToken;
  let voterToken;
  let ticketId;

  beforeEach(async () => {
    const reporter = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Reporter",
        email: "reporter@test.com",
        password: "Reporter@123"
      });

    const voter = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Voter",
        email: "voter@test.com",
        password: "Voter@123"
      });

    reporterToken = reporter.body.token;
    voterToken = voter.body.token;

    const ticket = await request(app)
      .post("/api/tickets")
      .set("Authorization", `Bearer ${reporterToken}`)
      .send({
        title: "Classroom projector not working",
        description: "The classroom projector is not displaying anything.",
        category: "infrastructure",
        building: "Voting Test Building",
        room: "301",
        visibility: "community"
      });

    ticketId = ticket.body.ticket._id;
  });

  test("Another student should be able to vote", async () => {
    const response = await request(app)
      .post(`/api/votes/${ticketId}/vote`)
      .set("Authorization", `Bearer ${voterToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.votesCount).toBe(1);
  });

  test("A student should not be able to vote twice", async () => {
    await request(app)
      .post(`/api/votes/${ticketId}/vote`)
      .set("Authorization", `Bearer ${voterToken}`);

    const response = await request(app)
      .post(`/api/votes/${ticketId}/vote`)
      .set("Authorization", `Bearer ${voterToken}`);

    expect(response.statusCode).toBe(409);
  });

  test("A reporter should not vote on their own complaint", async () => {
    const response = await request(app)
      .post(`/api/votes/${ticketId}/vote`)
      .set("Authorization", `Bearer ${reporterToken}`);

    expect(response.statusCode).toBe(403);
  });

  test("GET /api/tickets and GET /api/tickets/:id should reflect hasVoted accurately", async () => {
    // Before voting: both list and detail endpoints report hasVoted: false.
    const listBefore = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${voterToken}`);
    expect(listBefore.statusCode).toBe(200);
    const listedBefore = listBefore.body.tickets.find((t) => t._id === ticketId);
    expect(listedBefore).toBeDefined();
    expect(listedBefore.hasVoted).toBe(false);

    const detailBefore = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${voterToken}`);
    expect(detailBefore.statusCode).toBe(200);
    expect(detailBefore.body.ticket.hasVoted).toBe(false);

    // Vote once.
    const voteResponse = await request(app)
      .post(`/api/votes/${ticketId}/vote`)
      .set("Authorization", `Bearer ${voterToken}`);
    expect(voteResponse.statusCode).toBe(200);

    // After voting: both list and detail endpoints report hasVoted: true.
    const listAfter = await request(app)
      .get("/api/tickets")
      .set("Authorization", `Bearer ${voterToken}`);
    expect(listAfter.statusCode).toBe(200);
    const listedAfter = listAfter.body.tickets.find((t) => t._id === ticketId);
    expect(listedAfter).toBeDefined();
    expect(listedAfter.hasVoted).toBe(true);
    expect(listedAfter.votesCount).toBe(1);

    const detailAfter = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${voterToken}`);
    expect(detailAfter.statusCode).toBe(200);
    expect(detailAfter.body.ticket.hasVoted).toBe(true);
    expect(detailAfter.body.ticket.votesCount).toBe(1);
  });

  test("GET /api/tickets/:id returns complete fields for an unassigned and voted ticket", async () => {
    await request(app)
      .post(`/api/votes/${ticketId}/vote`)
      .set("Authorization", `Bearer ${voterToken}`);

    const response = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${voterToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.ticket.assignedTo).toBeNull();
    expect(response.body.ticket.reportedBy).toBeDefined();
    expect(response.body.ticket.scoreBreakdown).toBeDefined();
    expect(response.body.ticket.hasVoted).toBe(true);
    expect(response.body.ticket.votesCount).toBe(1);

    const ownerResponse = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${reporterToken}`);

    expect(ownerResponse.statusCode).toBe(200);
    expect(ownerResponse.body.ticket.assignedTo).toBeNull();
    expect(ownerResponse.body.ticket.hasVoted).toBe(false);
    expect(ownerResponse.body.ticket.votesCount).toBe(1);
  });
});
