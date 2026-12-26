const FanPrediction = require("../models/FanPrediction");
const Match = require("../../matches/models/Match");
const mongoose = require("mongoose");
const User = require("../../auth/models/User");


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
      cycleId: match.cycleId || 1,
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
  const match = await Match.findOne({ matchId }).lean();

  if (!match) {
    return null;
  }

  return FanPrediction.findOne({
    matchId,
    cycleId: match.cycleId || 1,
    userId,
  }).lean();
}
async function scoreFanPredictions(matchId) {
  const session = await mongoose.startSession();

  let scoredCount = 0;

  try {
    await session.withTransaction(async () => {
      scoredCount = 0;

      const match = await Match.findOne({ matchId }).session(session).lean();

      if (!match || match.status !== "completed" || !match.result) {
        throw new Error("Completed match result is not available");
      }

      const predictions = await FanPrediction.find({
        matchId,
        cycleId: match.cycleId || 1,
        isScored: false,
      }).session(session);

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
          },
          { session }
        );

        if (result.modifiedCount === 1) {
          if (points > 0) {
            const userResult = await User.updateOne(
              { _id: prediction.userId },
              { $inc: { totalPoints: points } },
              { session }
            );

            if (userResult.matchedCount !== 1) {
              throw new Error(
                `User not found for prediction ${prediction._id}`
              );
            }
          }

          scoredCount++;
        }
      }
    });

    return { scoredCount };
  } finally {
    await session.endSession();
  }
}

module.exports = {
  submitFanPrediction,
  scoreFanPredictions,
  getUserFanPrediction,
};