const express = require("express");

const {
  getMessages,
  postMessage,
} = require("./controllers/chatController");

const authenticate = require("../auth/middleware/authMiddleware");
const chatRateLimit = require("./middleware/chatRateLimit");

const router = express.Router();

router.get("/:matchId", getMessages);

router.post(
  "/:matchId",
  authenticate,
  chatRateLimit,
  postMessage
);

module.exports = router;