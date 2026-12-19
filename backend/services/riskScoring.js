const calculateSafetyScore = (text) => {
  const description = text.toLowerCase();

  // Ignore phrases that explicitly say the danger is absent or has stopped.
  const negatedPatterns = [
    /\b(no|not|without|never)\s+(?:any\s+)?(?:electrical\s+)?sparks?\b/g,
    /\b(no|not|without|never)\s+(?:any\s+)?(?:live\s+)?wires?\b/g,
    /\b(no|not|without|never)\s+(?:any\s+)?smoke\b/g,
    /\b(no|not|without|never)\s+(?:any\s+)?fire\b/g,
    /\b(?:sparks?|smoke|fire|leakage)\s+(?:have\s+)?stopped\b/g,
    /\b(?:no longer|not anymore)\s+(?:sparking|smoking|burning|leaking)\b/g,
  ];

  let activeText = description;

  for (const pattern of negatedPatterns) {
    activeText = activeText.replace(pattern, "");
  }

  const criticalPatterns = [
    /\b(person|student|staff|someone)\b.{0,40}\b(trapped|stuck)\b.{0,30}\b(lift|elevator|room)\b/,
    /\b(fire|flames|explosion|electric shock|electrocuted)\b/,
    /\b(gas leak|live wire|exposed wire|electrical sparks)\b/,
    /\b(building collapse|ceiling collapse|wall collapse)\b/,
  ];

  const highRiskPatterns = [
    /\b(smoke|short circuit|sparking|burning smell)\b/,
    /\b(water leakage near electrical|flooding)\b/,
    /\b(injury|injured|serious accident)\b/,
  ];

  if (criticalPatterns.some((pattern) => pattern.test(activeText))) {
    return { score: 40, level: "critical" };
  }

  if (highRiskPatterns.some((pattern) => pattern.test(activeText))) {
    return { score: 30, level: "high" };
  }

  if (/\b(dangerous|unsafe|hazard|emergency)\b/.test(activeText)) {
    return { score: 20, level: "medium" };
  }

  if (/\bsafety\b/.test(activeText)) {
    return { score: 10, level: "low" };
  }

  return { score: 0, level: "none" };
};

// Maximum age score: 10 points after 72 hours.
const calculateAgeScore = (createdAt) => {
  const ageInHours = Math.max(
    0,
    (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60)
  );

  return Math.min(10, Math.floor((ageInHours / 72) * 10));
};

// Convert numerical risk into a priority.
const getPriorityFromScore = (score) => {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
};

// Calculate risk using safety, votes and age only.
const calculateRiskScore = async ({
  title,
  description,
  category,
  votesCount = 0,
  createdAt = new Date(),
}) => {
  const safetyText = `${title || ""} ${description || ""} ${category || ""}`;

  const safetyResult = calculateSafetyScore(safetyText);
  const votes = Math.min(Math.max(0, Number(votesCount) || 0) * 2, 25);
  const age = calculateAgeScore(createdAt);

  const total = Math.min(
    safetyResult.score + votes + age,
    75
  );

  // Critical safety incidents always receive critical priority.
  const priority =
    safetyResult.level === "critical"
      ? "critical"
      : getPriorityFromScore(total);

  return {
    riskScore: total,
    priority,
    safetyLevel: safetyResult.level,
    scoreBreakdown: {
      safety: safetyResult.score,
      votes,
      age,
    },
  };
};

module.exports = {
  calculateSafetyScore,
  calculateAgeScore,
  getPriorityFromScore,
  calculateRiskScore,
};
