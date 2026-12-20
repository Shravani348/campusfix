import "./RiskBreakdown.css";

const MAX_TOTAL_SCORE = 75;
const MAX_SAFETY_SCORE = 40;
const MAX_VOTES_SCORE = 25;
const MAX_AGE_SCORE = 10;

// Derive safety level label directly from backend scoreBreakdown.safety values.
function getSafetyLevelFromScore(safetyScore) {
  const score = Number(safetyScore) || 0;
  if (score >= 40) return { label: "Critical", key: "critical" };
  if (score >= 30) return { label: "High", key: "high" };
  if (score >= 20) return { label: "Medium", key: "medium" };
  if (score >= 10) return { label: "Low", key: "low" };
  return { label: "None", key: "none" };
}

// Clamp numeric progress bar widths between 0% and 100%.
function getClampedPercent(value, max) {
  if (!max || max <= 0) return 0;
  const num = Number(value) || 0;
  return Math.min(Math.max((num / max) * 100, 0), 100);
}

// Format priority label cleanly.
function formatPriority(priority = "low") {
  const safe = typeof priority === "string" && priority.trim()
    ? priority.trim().toLowerCase()
    : "low";
  return {
    key: safe,
    label: safe.charAt(0).toUpperCase() + safe.slice(1),
  };
}

// Render real backend risk score (out of 75), priority, derived safety level, and 3 factor bars.
function RiskBreakdown({ riskScore = 0, priority = "low", scoreBreakdown = {} }) {
  const breakdown = scoreBreakdown && typeof scoreBreakdown === "object"
    ? scoreBreakdown
    : {};

  const safetyPoints = Math.max(0, Number(breakdown.safety) || 0);
  const votesPoints = Math.max(0, Number(breakdown.votes) || 0);
  const agePoints = Math.max(0, Number(breakdown.age) || 0);
  const totalScore = Math.max(0, Number(riskScore) || 0);

  const safetyLevel = getSafetyLevelFromScore(safetyPoints);
  const priorityMeta = formatPriority(priority);

  const factors = [
    {
      key: "safety",
      label: "Safety",
      points: safetyPoints,
      max: MAX_SAFETY_SCORE,
      tone: safetyLevel.key === "none" ? "neutral" : safetyLevel.key,
    },
    {
      key: "votes",
      label: "Votes",
      points: votesPoints,
      max: MAX_VOTES_SCORE,
      tone: "brand",
    },
    {
      key: "age",
      label: "Age",
      points: agePoints,
      max: MAX_AGE_SCORE,
      tone: "neutral",
    },
  ];

  return (
    <div className="cf-risk-breakdown">
      <div className="cf-risk-summary">
        <div className="cf-risk-total">
          <strong>{totalScore}</strong>
          <span>/ {MAX_TOTAL_SCORE} Risk Score</span>
        </div>

        <div className="cf-risk-badges">
          <span className={`cf-risk-priority-badge priority-${priorityMeta.key}`}>
            {priorityMeta.label} Priority
          </span>
          <span className={`cf-safety-badge safety-${safetyLevel.key}`}>
            Safety: {safetyLevel.label}
          </span>
        </div>
      </div>

      <div className="cf-risk-factors">
        {factors.map((factor) => {
          const width = getClampedPercent(factor.points, factor.max);

          return (
            <div className="cf-risk-factor" key={factor.key}>
              <div className="cf-risk-factor-head">
                <span className="cf-risk-factor-label">{factor.label}</span>
                <strong className="cf-risk-factor-value">
                  {factor.points} / {factor.max}
                </strong>
              </div>

              <div
                className="cf-risk-track"
                role="progressbar"
                aria-label={`${factor.label} risk factor`}
                aria-valuenow={factor.points}
                aria-valuemin={0}
                aria-valuemax={factor.max}
              >
                <div
                  className={`cf-risk-fill tone-${factor.tone}`}
                  style={{ width: `${width}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default RiskBreakdown;
