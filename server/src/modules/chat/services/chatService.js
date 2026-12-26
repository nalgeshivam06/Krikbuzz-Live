
const ChatMessage = require("../models/ChatMessage");
const Match = require("../../matches/models/Match");
const {
  moderateChatMessage,
} = require("../../ai/services/geminiService");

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

async function createMessage({
  matchId,
  userId,
  username,
  message,
}) {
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

  if (cleanUsername.length < 3 || cleanUsername.length > 24) {
    const error = new Error("Invalid authenticated username");
    error.statusCode = 400;
    throw error;
  }

  if (cleanMessage.length < 1 || cleanMessage.length > 300) {
    const error = new Error(
      "Message must be between 1 and 300 characters"
    );
    error.statusCode = 400;
    throw error;
  }

  // Moderate before saving anything to MongoDB.
  let moderation;

  try {
    moderation = await moderateChatMessage(cleanMessage);
  } catch (cause) {
    console.error("Gemini moderation failed:", cause.message);

    const error = new Error(
      "Chat moderation is temporarily unavailable. Please try again."
    );
    error.statusCode = 503;
    throw error;
  }

  if (!moderation.approved) {
    const error = new Error(
      "Your message was rejected by chat moderation."
    );
    error.statusCode = 400;
    error.code = "CHAT_MESSAGE_REJECTED";
    throw error;
  }

  // Only approved messages reach MongoDB.
  return ChatMessage.create({
    matchId,
    userId,
    username: cleanUsername,
    message: cleanMessage,
    isModerated: true,
  });
}

module.exports = {
  getRecentMessages,
  createMessage,
};
