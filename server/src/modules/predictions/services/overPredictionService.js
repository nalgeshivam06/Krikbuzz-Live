const mongoose = require("mongoose");

const Match = require("../../matches/models/Match");
const Ball = require("../../matches/models/Ball");
const User = require("../../auth/models/User");
const OverPrediction = require("../models/OverPrediction");

const VALID_BUCKETS = ["0-5", "6-10", "11+"];

function getBucket(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

function calculatePoints(predicted, actual) {
  if (predicted === actual) return 10;

  const difference = Math.abs(
    VALID_BUCKETS.indexOf(predicted) - VALID_BUCKETS.indexOf(actual),
  );

  return difference === 1 ? 3 : 0;
}

async function submitOverPrediction({
  matchId,
  userId,
  innings,
  over,
  bucket,
}) {
  if (!Number.isInteger(innings) || innings < 1) {
    throw new Error("Invalid innings");
  }

  if (!Number.isInteger(over) || over < 0) {
    throw new Error("Invalid over");
  }

  if (!VALID_BUCKETS.includes(bucket)) {
    throw new Error("Invalid prediction bucket");
  }

  const session = await mongoose.startSession();
  let createdPrediction;

  try {
    await session.withTransaction(async () => {
      const match = await Match.findOne({ matchId }).session(session);

      if (!match) throw new Error("Match not found");
      if (match.status !== "live") {
        throw new Error("Match is not live");
      }

      if (match.currentInnings !== innings) {
        throw new Error("This innings is not currently active");
      }

      const expectedOver = Math.floor(match.score.legalBalls / 6);

      if (over !== expectedOver) {
        throw new Error("You can only predict the upcoming over");
      }

      const lock = match.overPredictionLock;

      if (
        lock &&
        lock.cycleId === match.cycleId &&
        lock.innings === innings &&
        lock.over === over
      ) {
        const lockError = new Error(
          "Predictions are locked because this over has started",
        );

        lockError.statusCode = 409;
        throw lockError;
      }
      // Serialize submissions against the first actual delivery.
      match.predictionRevision = (match.predictionRevision || 0) + 1;

      await match.save({ session });

      const [prediction] = await OverPrediction.create(
        [
          {
            matchId,
            cycleId: match.cycleId,
            innings,
            over,
            userId,
            bucket,
          },
        ],
        { session },
      );

      createdPrediction = prediction;
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicateError = new Error("You have already predicted this over");
      duplicateError.statusCode = 409;
      throw duplicateError;
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return createdPrediction;
}

async function scoreCompletedOver(matchId, innings, over, cycleId) {
  const match = await Match.findOne({ matchId }).lean();

  if (!match) return { scoredCount: 0 };

  const balls = await Ball.find({
    matchId,
    cycleId,
    innings,
    over,
  }).lean();

  const legalBalls = balls.filter((ball) => ball.isLegalDelivery).length;

  const inningsHasEnded =
    match.cycleId !== cycleId ||
    match.status === "completed" ||
    match.currentInnings !== innings;

  if (legalBalls < 6 && !inningsHasEnded) {
    return { scoredCount: 0 };
  }

  if (balls.length === 0) {
    return { scoredCount: 0 };
  }

  const actualRuns = balls.reduce(
    (total, ball) => total + (ball.runs?.total ?? 0),
    0,
  );

  const actualBucket = getBucket(actualRuns);
  const session = await mongoose.startSession();

  let scoredCount = 0;

  try {
    await session.withTransaction(async () => {
      const predictions = await OverPrediction.find({
        matchId,
        cycleId,
        innings,
        over,
        isScored: false,
      }).session(session);

      for (const prediction of predictions) {
        const points = calculatePoints(prediction.bucket, actualBucket);

        const updated = await OverPrediction.updateOne(
          {
            _id: prediction._id,
            isScored: false,
          },
          {
            $set: {
              isScored: true,
              actualRuns,
              pointsAwarded: points,
            },
          },
          { session },
        );

        if (updated.modifiedCount !== 1) continue;

        if (points > 0) {
          await User.updateOne(
            { _id: prediction.userId },
            { $inc: { totalPoints: points } },
            { session },
          );
        }

        scoredCount++;
      }
    });
  } finally {
    await session.endSession();
  }

  return { scoredCount, actualRuns, actualBucket };
}

module.exports = {
  submitOverPrediction,
  scoreCompletedOver,
};
