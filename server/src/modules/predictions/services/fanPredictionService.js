const FanPrediction = require("../models/FanPrediction");
const Match = require("../../matches/models/Match");

const POINTS_FOR_CORRECT_PREDICTION = 10;

async function submitFanPrediction({ matchId, userId, predictedResult }) {
  const match = await Match.findOne({ matchId }).lean();

  if (!match) {
    const error = new Error("Match not found");
    error.statusCode = 404;
    throw error;
  }

  if (match.status !== "scheduled" && match.status !== "live") {
    const error = new Error("Predictions are closed for this match");
    error.statusCode = 400;
    throw error;
  }

  if (!["home", "away", "tie"].includes(predictedResult)) {
    const error = new Error("Invalid predicted result");
    error.statusCode = 400;
    throw error;
  }

  try {
    return await FanPrediction.create({
      matchId,
      userId,
      predictedResult,
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicateError = new Error(
        "You have already predicted for this match"
      );
      duplicateError.statusCode = 409;
      throw duplicateError;
    }

    throw error;
  }
}
async function getUserFanPrediction({ matchId, userId }) {
  return FanPrediction.findOne({
    matchId,
    userId,
  }).lean();
}

async function scoreFanPredictions(matchId) {
  const match = await Match.findOne({ matchId }).lean();

  if (!match || match.status !== "completed" || !match.result) {
    throw new Error("Completed match result is not available");
  }

  const predictions = await FanPrediction.find({
    matchId,
    isScored: false,
  });

  let scoredCount = 0;

  for (const prediction of predictions) {
    const isCorrect = prediction.predictedResult === match.result;
    const points = isCorrect ? POINTS_FOR_CORRECT_PREDICTION : 0;

    const result = await FanPrediction.updateOne(
      { _id: prediction._id, isScored: false },
      {
        $set: {
          isScored: true,
          pointsAwarded: points,
        },
      }
    );

    if (result.modifiedCount === 1) {
      if (points > 0) {
        const User = require("../../auth/models/User");

        await User.updateOne(
          { _id: prediction.userId },
          { $inc: { totalPoints: points } }
        );
      }

      scoredCount++;
    }
  }

  return { scoredCount };
}

module.exports = {
  submitFanPrediction,
  scoreFanPredictions,
  getUserFanPrediction,
};