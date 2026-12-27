
const express = require("express");
const {
  getMessages,
  postMessage,
} = require("../chat/controllers/chatController");

const {
  askMatch,
} = require("../ai/controllers/aiController");

const {
  getLeaderboard,
} = require("../leaderboard/controllers/leaderboardController");

const chatRateLimit = require("../chat/middleware/chatRateLimit");

const {
  getMatches,
  getMatch,
  getMatchScoreboard,
  getMatchBalls,
  getMatchSummary,
} = require("./controllers/matchController");

const authenticate = require("../auth/middleware/authMiddleware");
const {
  authorizeAdmin,
} = require("../auth/middleware/authMiddleware");

const {
  submitOverPredictionController,
} = require("../predictions/controllers/overPredictionController");

const {
  generateNextBall,
} = require("./simulator/matchSimulator");

const router = express.Router();

router.get("/", getMatches);
router.get("/:id/scoreboard", getMatchScoreboard);
router.get("/:id/balls", getMatchBalls);
router.get("/:id/summary", getMatchSummary);
router.get("/:id/summary", getMatchSummary);

router.post(
  "/:id/predictions",
  authenticate,
  submitOverPredictionController
);

router.post("/:id/simulate", authenticate, authorizeAdmin, async (req, res, next) => {
  try {
    const ball = await generateNextBall(req.params.id);

    if (!ball) {
      return res.status(409).json({
        success: false,
        message: "A delivery could not be generated. Check the match status or simulator lock.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Delivery generated successfully",
      ball,
    });
  } catch (error) {
    if (error.message === "Match not found") {
      return res.status(404).json({ success: false, message: error.message });
    }

    if (
      error.message === "Match is not live" ||
      error.message === "This match has already completed"
    ) {
      return res.status(409).json({ success: false, message: error.message });
    }

    if (error.message === "A delivery is already being generated") {
      return res.status(409).json({ success: false, message: error.message });
    }

    next(error);
  }
});
router.post(
  "/:id/chat",
  authenticate,
  chatRateLimit,
  (req, res, next) => {
    req.params.matchId = req.params.id;
    postMessage(req, res, next);
  }
);

router.post(
  "/:id/ask",
  (req, res, next) => {
    req.params.matchId = req.params.id;
    askMatch(req, res, next);
  }
);

router.get(
  "/:id/leaderboard",
  getLeaderboard
);

router.get("/:id", getMatch);

module.exports = router;
