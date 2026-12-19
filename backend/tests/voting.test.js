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
});
