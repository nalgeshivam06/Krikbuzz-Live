
const Match = require("../../matches/models/Match");
const Prediction = require("../models/Prediction");
const { calculatePrediction } = require("../services/predictionService");

async function getLatestPrediction(req, res, next) {
  try {
    const { matchId } = req.params;

    const match = await Match.findOne({ matchId }).lean();

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found",
      });
    }

    const prediction = calculatePrediction(match);

    const savedPrediction = await Prediction.findOneAndUpdate(
      {
        matchId,
        seq: match.currentSeq,
      },
      {
        $set: {
          innings: match.currentInnings,
          homeWinProbability: prediction.homeWinProbability,
          awayWinProbability: prediction.awayWinProbability,
          predictedWinner: prediction.predictedWinner,
          projectedScore: prediction.projectedScore,
          modelVersion: prediction.modelVersion,
        },
      },
      {
        returnDocument: 'after',
        upsert: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      data: {
        ...prediction,
        _id: savedPrediction._id,
        createdAt: savedPrediction.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function getPredictionHistory(req, res, next) {
  try {
    const { matchId } = req.params;

    const matchExists = await Match.exists({ matchId });

    if (!matchExists) {
      return res.status(404).json({
        success: false,
        message: "Match not found",
      });
    }

    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 20, 1),
      100
    );

    const predictions = await Prediction.find({ matchId })
      .sort({ seq: -1 })
      .limit(limit)
      .lean();

    return res.status(200).json({
      success: true,
      count: predictions.length,
      data: predictions.reverse(),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getLatestPrediction,
  getPredictionHistory,
};
