
const ChatMessage = require("../models/ChatMessage");
const Match = require("../../matches/models/Match");

async function getRecentMessages(matchId, limit = 50) {
  const match = await Match.findOne({ matchId }).select("_id");

  if (!match) {
    const error = new Error("Match not found");
    error.statusCode = 404;
    throw error;
  }

  const messages = await ChatMessage.find({ matchId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return messages.reverse();
}

async function createMessage({ matchId, username, message }) {
  const match = await Match.findOne({ matchId }).select("_id");

  if (!match) {
    const error = new Error("Match not found");
    error.statusCode = 404;
    throw error;
  }

  const cleanUsername =
    typeof username === "string" ? username.trim() : "";

  const cleanMessage =
    typeof message === "string" ? message.trim() : "";

  if (cleanUsername.length < 2 || cleanUsername.length > 24) {
    const error = new Error("Username must be between 2 and 24 characters");
    error.statusCode = 400;
    throw error;
  }

  if (cleanMessage.length < 1 || cleanMessage.length > 300) {
    const error = new Error("Message must be between 1 and 300 characters");
    error.statusCode = 400;
    throw error;
  }

  return ChatMessage.create({
    matchId,
    username: cleanUsername,
    message: cleanMessage,
  });
}

module.exports = {
  getRecentMessages,
  createMessage,
};
