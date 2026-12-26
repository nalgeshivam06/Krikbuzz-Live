
const express = require("express");

const {
  getLatestPrediction,
  getPredictionHistory,
} = require("./controllers/predictionController");

const router = express.Router();

router.get("/:matchId", getLatestPrediction);
router.get("/:matchId/history", getPredictionHistory);

module.exports = router;

