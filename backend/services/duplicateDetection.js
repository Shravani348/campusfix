const Ticket = require("../models/Ticket");

// Convert text into a set of meaningful words.
const tokenize = (text) => {
  return new Set(
    text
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
  excludeId,
}) => {
  const filter = {
    building: { $regex: `^${building}$`, $options: "i" },
    visibility: "community",
    status: { $in: ["open", "assigned", "in_progress"] },
  };

  // If a room is provided, compare tickets from that room.
  if (room) {
    filter.room = { $regex: `^${room}$`, $options: "i" };
  }

  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const existingTickets = await Ticket.find(filter)
    .select("title description category building room status votesCount")
    .limit(100)
    .lean();

  const newText = `${title} ${description}`;

  const matches = existingTickets
    .map((ticket) => {
      const existingText = `${ticket.title} ${ticket.description}`;

      const similarity = calculateSimilarity(
        newText,
        existingText
      );

      return {
        ...ticket,
        similarity: Number(similarity.toFixed(2)),
      };
    })
    .filter((ticket) => ticket.similarity >= 0.35)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);

  return matches;
};

module.exports = {
  calculateSimilarity,
  findSimilarTickets,
};
