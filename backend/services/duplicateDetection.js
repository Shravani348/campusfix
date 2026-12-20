const Ticket = require("../models/Ticket");

// Minimum Jaccard similarity required to treat two complaints as likely duplicates.
const SIMILARITY_THRESHOLD = 0.25;

// Escape user input before building MongoDB regex filters.
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Trim and collapse repeated whitespace for consistent location matching.
const normalizeLocation = (value = "") =>
  String(value).trim().replace(/\s+/g, " ");

// Strip an optional leading "Room " prefix so "Room 204" matches "204".
const normalizeRoom = (value = "") =>
  normalizeLocation(value).replace(/^room\s+/i, "");

// Convert text into a set of meaningful words.
const tokenize = (text) => {
  return new Set(
    String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2)
  );
};

// Calculate Jaccard similarity between two text sets.
const calculateSimilarity = (textA, textB) => {
  const wordsA = tokenize(textA);
  const wordsB = tokenize(textB);

  if (wordsA.size === 0 || wordsB.size === 0) {
    return 0;
  }

  const intersection = [...wordsA].filter((word) =>
    wordsB.has(word)
  ).length;

  const union = new Set([...wordsA, ...wordsB]).size;

  return intersection / union;
};

// Find similar community tickets in the same location.
const findSimilarTickets = async ({
  title,
  description,
  building,
  room,
  assetType = "",
  issueType = "",
  excludeId,
}) => {
  const normalizedBuilding = normalizeLocation(building);
  const normalizedRoom = normalizeRoom(room);

  const filter = {
    building: {
      $regex: `^\\s*${escapeRegex(normalizedBuilding)}\\s*$`,
      $options: "i",
    },
    visibility: "community",
    status: { $in: ["open", "assigned", "in_progress"] },
  };

  // If a room is provided, compare tickets from that room.
  if (normalizedRoom) {
    filter.room = {
      $regex: `^\\s*(?:room\\s+)?${escapeRegex(normalizedRoom)}\\s*$`,
      $options: "i",
    };
  }

  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const existingTickets = await Ticket.find(filter)
    .select("title description assetType issueType category building room status votesCount")
    .limit(100)
    .lean();

  const newText = `${title} ${description} ${assetType} ${issueType}`;

  const matches = existingTickets
    .map((ticket) => {
      const existingText = `${ticket.title} ${ticket.description} ${ticket.assetType || ""} ${ticket.issueType || ""}`;

      const similarity = calculateSimilarity(
        newText,
        existingText
      );

      return {
        ...ticket,
        similarity: Number(similarity.toFixed(2)),
      };
    })
    .filter((ticket) => ticket.similarity >= SIMILARITY_THRESHOLD)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);

  return matches;
};

module.exports = {
  SIMILARITY_THRESHOLD,
  calculateSimilarity,
  findSimilarTickets,
};
