const express = require("express");

const {
  getMatches,
  getMatch,
  getMatchScoreboard,
  getMatchBalls,
} = require("./controllers/matchController");
const authenticate = require("../auth/middleware/authMiddleware");

const {
  submitOverPredictionController,
} = require("../predictions/controllers/overPredictionController");

const router = express.Router();

router.get("/", getMatches);
router.get("/:id/scoreboard", getMatchScoreboard);
router.get("/:id/balls", getMatchBalls);
router.get("/:id", getMatch);
router.post(
  "/:id/predictions",
  authenticate,
  submitOverPredictionController
);

module.exports = router;