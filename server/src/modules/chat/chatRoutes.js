const express = require("express");
const {
  getMessages,
  postMessage,
} = require("./controllers/chatController");

const router = express.Router();

router.get("/:matchId", getMessages);
router.post("/:matchId", postMessage);

module.exports = router;