const express = require("express");

const {
  getLatestPrediction,
  getPredictionHistory,
} = require("./controllers/predictionController");

const {
  submitPrediction,
  getMyPrediction,
} = require("./controllers/fanPredictionController");

const authenticate = require("../auth/middleware/authMiddleware");

const router = express.Router();

// AI-generated match predictions (public)
router.get("/:matchId", getLatestPrediction);
router.get("/:matchId/history", getPredictionHistory);

// User-submitted fan predictions (authentication required)
router.post("/:matchId/fan", authenticate, submitPrediction);

router.get("/:matchId/fan", authenticate, getMyPrediction);

module.exports = router;