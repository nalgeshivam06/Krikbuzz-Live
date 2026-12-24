
const mongoose = require("mongoose");

const Match = require("../models/Match");
const Ball = require("../models/Ball");

const {
  updateScore,
  calculateBallScore,
} = require("./scoringEngine");
const { broadcastBall } = require("../websocket/wsManager");

async function addBall(matchId, ballData) {
  const session = await mongoose.startSession();

  let savedBall;

  try {
    await session.withTransaction(async () => {
      // 1. Find the match inside the transaction.
      const match = await Match.findOne({ matchId }).session(session);

      if (!match) {
        throw new Error("Match not found");
      }

      if (match.status !== "live") {
        throw new Error("Match is not live");
      }

      if (ballData.innings !== match.currentInnings) {
        throw new Error("Invalid innings");
      }

      // 2. Calculate delivery details.
      const result = calculateBallScore(ballData);

      const nextSeq = match.currentSeq + 1;

      const nextScore = updateScore(match.score, ballData);

      // 3. Create the ball record.
      const [ball] = await Ball.create(
        [
          {
            ...ballData,
            matchId,
            seq: nextSeq,
            runs: {
              batter: result.batterRuns,
              extras: result.extraRuns,
              total: result.totalRuns,
            },
            isLegalDelivery: result.isLegalDelivery,
          },
        ],
        { session }
      );

      // 4. Update the scoreboard.
      match.currentSeq = nextSeq;
      match.score = {
        runs: nextScore.runs,
        wickets: nextScore.wickets,
        legalBalls: nextScore.legalBalls,
        runRate: nextScore.runRate,
      };

      await match.save({ session });

      savedBall = ball;
    });

    broadcastBall(matchId, savedBall);

    return savedBall;
  } finally {
    await session.endSession();
  }
}


async function getBalls(matchId, since = 0) {
  const match = await Match.findOne({ matchId });

  if (!match) {
    throw new Error("Match not found");
  }

  return Ball.find({
    matchId,
    seq: { $gt: since },
  })
    .sort({ seq: 1 })
    .lean();
}


module.exports = {
  addBall,
  getBalls,
};
