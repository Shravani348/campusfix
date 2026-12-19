const {
  calculateSafetyScore,
  calculateAgeScore,
  getPriorityFromScore,
  calculateRiskScore,
} = require("../services/riskScoring");

describe("Risk scoring service", () => {
  test("detects an active critical safety incident", () => {
    const result = calculateSafetyScore("Electrical sparks near an exposed wire");
    expect(result.level).toBe("critical");
    expect(result.score).toBe(40);
  });

  test("does not flag sparks when the description says there are no sparks", () => {
    const result = calculateSafetyScore("There are no sparks now");
    expect(result.level).toBe("none");
    expect(result.score).toBe(0);
  });

  test("gives critical priority for a critical safety incident even below 75 points", async () => {
    const result = await calculateRiskScore({
      title: "Person trapped in lift",
      description: "A student is trapped in the lift",
      category: "safety",
      votesCount: 0,
      createdAt: new Date(),
    });

    expect(result.riskScore).toBeLessThan(75);
    expect(result.priority).toBe("critical");
  });

  test("caps vote score at 25 points", async () => {
    const result = await calculateRiskScore({
      title: "Broken classroom chair",
      description: "A chair is broken",
      category: "infrastructure",
      votesCount: 100,
      createdAt: new Date(),
    });

    expect(result.scoreBreakdown.votes).toBe(25);
  });

  test("caps age score at 10 points", () => {
    const moreThan72HoursAgo = new Date(Date.now() - 100 * 60 * 60 * 1000);
    expect(calculateAgeScore(moreThan72HoursAgo)).toBe(10);
  });

  test.each([
    [24, "low"],
    [25, "medium"],
    [49, "medium"],
    [50, "high"],
    [74, "high"],
    [75, "critical"],
  ])("maps risk score %i to %s priority", (score, expected) => {
    expect(getPriorityFromScore(score)).toBe(expected);
  });
});
