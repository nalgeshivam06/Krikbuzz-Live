const {
  getRecentMessages,
  createMessage,
} = require("../services/chatService");

const {
  broadcastChatMessage,
} = require("../../matches/websocket/wsManager");

async function getMessages(req, res, next) {
  try {
    const requestedLimit = Number(req.query.limit) || 50;
    const limit = Math.min(Math.max(requestedLimit, 1), 100);

    const messages = await getRecentMessages(
      req.params.matchId,
      limit
    );

    res.status(200).json({
      success: true,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
}

async function postMessage(req, res, next) {
  try {
    const savedMessage = await createMessage({
      matchId: req.params.matchId,
      userId: req.user.userId,
      username: req.user.username,
      message: req.body.text ?? req.body.message,
    });

    broadcastChatMessage(req.params.matchId, savedMessage);

    res.status(201).json({
      success: true,
      data: savedMessage,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getMessages,
  postMessage,
};