
const express = require("express");

const {
  getMatches,
  getMatch,
  getMatchBalls,
} = require("./controllers/matchController");

const router = express.Router();

router.get("/", getMatches);
router.get("/:id/balls", getMatchBalls);
router.get("/:id", getMatch);

module.exports = router;
