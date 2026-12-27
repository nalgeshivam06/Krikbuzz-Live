const mongoose = require("mongoose");

const Match = require("../models/Match");
const Ball = require("../models/Ball");
const Prediction = require("../../predictions/models/Prediction");
const {
  calculatePrediction,
} = require("../../predictions/services/predictionService");
const { getMatchRules } = require("../config/matchRules");
const {
  scoreFanPredictions,
} = require("../../predictions/services/fanPredictionService");
const {
  updateScore,
  calculateBallScore,
  normalizeExtras,
  isInningsComplete,
} = require("./scoringEngine");

const {
  broadcastBall,
  broadcastCommentary,
  broadcastPrediction,
} = require("../websocket/wsManager");

const { generateBallCommentary } = require("../../ai/services/geminiService");
const { createAndSaveInningsSummary } = require("../../ai/services/inningsSummaryService");

const {
  updatePlayerPositions,
  rotateBowler,
  updateBowlingFigures,
} = require("./playerService");

const { getBattingTeamKey, createInningsPlayers } = require("./inningsService");

const {
  scoreCompletedOver,
} = require("../../predictions/services/overPredictionService");

function generateCommentaryInBackground(matchId, ball) {
  generateBallCommentary(ball.toObject())
    .then(async (commentary) => {
      const updatedBall = await Ball.findOneAndUpdate(
        {
          matchId,
          seq: ball.seq,
          cycleId: ball.cycleId,
        },
        { $set: { commentary } },
        { returnDocument: "after" },
      );

      if (!updatedBall) return;

      broadcastCommentary(matchId, {
        seq: updatedBall.seq,
        commentary: updatedBall.commentary,
      });

      console.log(`AI COMMENTARY GENERATED: ${matchId} | Ball ${ball.seq}`);
    })
    .catch((error) => {
      console.error(
        `AI COMMENTARY FAILED: ${matchId} | Ball ${ball.seq}:`,
        error.message,
      );
    });
}
async function addBall(matchId, ballData) {
  const session = await mongoose.startSession();

  let savedBall;
  let completedInnings = null;
  let completedCycleId = null;

  try {
    await session.withTransaction(async () => {
      // 1. Find and validate the match.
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

      const matchRules = getMatchRules(match.format);

      // 2. Calculate delivery details.
      const result = calculateBallScore(ballData);
      const normalizedExtras = normalizeExtras(ballData.extras);

      const normalizedBallData = {
        ...ballData,
        extras: normalizedExtras,
      };

      const nextSeq = match.currentSeq + 1;
      const nextScore = updateScore(match.score, normalizedBallData);

      const isFinalInnings = match.currentInnings === matchRules.maxInnings;

      const inningsCompleted = isInningsComplete(
        nextScore,
        matchRules.maxOvers,
        isFinalInnings ? match.target : null,
      );

      const currentPlayers = match.currentPlayers;

      if (!currentPlayers) {
        throw new Error("Current player information is missing");
      }

      // 3. Validate wicket information.
      if (ballData.wicket?.isWicket) {
        const dismissedRole = ballData.wicket.dismissedPlayerRole;

        if (!["striker", "nonStriker"].includes(dismissedRole)) {
          throw new Error("Invalid dismissed player role");
        }

        const dismissedPlayer =
          dismissedRole === "striker"
            ? currentPlayers.striker
            : currentPlayers.nonStriker;

        if (ballData.wicket.playerOut !== dismissedPlayer) {
          throw new Error("Dismissed player does not match current players");
        }

        if (!ballData.wicket.kind) {
          throw new Error("Wicket dismissal type is required");
        }

        const nextBatterIndex = currentPlayers.nextBatterIndex ?? 2;

        if (
          match.score.wickets < 9 &&
          !currentPlayers.battingOrder?.[nextBatterIndex]
        ) {
          throw new Error("No incoming batter available");
        }
      }

      // 4. Update player positions and bowling figures.
      let nextPlayers = updatePlayerPositions(
        currentPlayers,
        normalizedBallData,
        result.isLegalDelivery,
        nextScore.legalBalls,
      );

      nextPlayers.bowlingFigures = updateBowlingFigures(
        nextPlayers,
        normalizedBallData,
        result.isLegalDelivery,
      );

      // Select a new bowler after every completed over.
      if (
        !inningsCompleted &&
        result.isLegalDelivery &&
        nextScore.legalBalls > 0 &&
        nextScore.legalBalls % 6 === 0
      ) {
        nextPlayers = rotateBowler(nextPlayers, match.format);
      }

      // Lock predictions for this over when its first delivery begins.
      const currentLock = match.overPredictionLock;

      if (
        !currentLock ||
        currentLock.cycleId !== match.cycleId ||
        currentLock.innings !== ballData.innings ||
        currentLock.over !== ballData.over
      ) {
        match.overPredictionLock = {
          cycleId: match.cycleId,
          innings: ballData.innings,
          over: ballData.over,
          lockedAt: new Date(),
        };
      }

      // 5. Create the ball record.
      const [ball] = await Ball.create(
        [
          {
            ...normalizedBallData,
            matchId,
            seq: nextSeq,
            cycleId: match.cycleId,
            runs: {
              batter: result.batterRuns,
              extras: result.extraRuns,
              total: result.totalRuns,
              completed: normalizedBallData.runs?.completed ?? 0,
            },
            extras: normalizedExtras,
            isLegalDelivery: result.isLegalDelivery,
          },
        ],
        { session },
      );

      // 6. Update the scoreboard.
      match.currentSeq = nextSeq;

      match.score = {
        runs: nextScore.runs,
        wickets: nextScore.wickets,
        legalBalls: nextScore.legalBalls,
        runRate: nextScore.runRate,
      };

      match.currentPlayers = nextPlayers;

      // 7. Handle innings completion and transitions.
      if (inningsCompleted) {
        completedInnings = ballData.innings;
        completedCycleId = match.cycleId;
        const battingTeamKey = getBattingTeamKey(match.currentInnings);

        const battingTeamName =
          battingTeamKey === "home"
            ? match.teams.home.name
            : match.teams.away.name;

        match.inningsScores.push({
          innings: match.currentInnings,
          battingTeam: battingTeamName,
          runs: nextScore.runs,
          wickets: nextScore.wickets,
          legalBalls: nextScore.legalBalls,
          runRate: nextScore.runRate,
        });

        if (match.currentInnings >= matchRules.maxInnings) {
          // All innings are complete.
          match.status = "completed";

          const homeRuns = match.inningsScores
            .filter((item) => item.innings % 2 === 1)
            .reduce((total, item) => total + item.runs, 0);

          const awayRuns = match.inningsScores
            .filter((item) => item.innings % 2 === 0)
            .reduce((total, item) => total + item.runs, 0);

          if (homeRuns > awayRuns) {
            match.result = "home";
            match.winner = match.teams.home.name;
          } else if (awayRuns > homeRuns) {
            match.result = "away";
            match.winner = match.teams.away.name;
          } else {
            match.result = "tie";
            match.winner = null;
          }
        } else {
          const nextInnings = match.currentInnings + 1;

          match.currentInnings = nextInnings;

          // Set the target when the final innings begins.
          if (nextInnings === matchRules.maxInnings) {
            if (match.format === "TEST") {
              const homeRuns = match.inningsScores
                .filter((item) => item.innings % 2 === 1)
                .reduce((total, item) => total + item.runs, 0);

              const awayRuns = match.inningsScores
                .filter((item) => item.innings % 2 === 0)
                .reduce((total, item) => total + item.runs, 0);

              match.target = Math.max(1, homeRuns - awayRuns + 1);
            } else {
              match.target = nextScore.runs + 1;
            }
          }

          // Reset the scoreboard for the new innings.
          match.score = {
            runs: 0,
            wickets: 0,
            legalBalls: 0,
            runRate: 0,
          };

          // Initialize players from the saved team lineups.
          match.currentPlayers = createInningsPlayers(
            match.lineups,
            nextInnings,
          );
        }
      }

      await match.save({ session });

      savedBall = ball;
    });

    // Broadcast immediately; AI commentary must never block live scoring.
    broadcastBall(matchId, savedBall);

    // Generate and publish AI commentary asynchronously.
    generateCommentaryInBackground(matchId, savedBall);

    if (completedInnings !== null) {
      createAndSaveInningsSummary(matchId, completedInnings, completedCycleId)
        .catch((error) => console.error("Innings summary generation failed:", error.message));
    }

    // Score predictions when this over or innings closes.
    try {
      const result = await scoreCompletedOver(
        matchId,
        savedBall.innings,
        savedBall.over,
        savedBall.cycleId,
      );

      if (result.scoredCount > 0) {
        console.log(
          `OVER PREDICTIONS: ${result.scoredCount} predictions scored`,
        );
      }
    } catch (error) {
      console.error("Over prediction scoring failed:", error.message);
    }

    // Calculate and broadcast the updated prediction.
    // Prediction failures must never affect ball processing.
    try {
      const updatedMatch = await Match.findOne({ matchId }).lean();

      if (updatedMatch) {
        const prediction = calculatePrediction(updatedMatch);

        const savedPrediction = await Prediction.findOneAndUpdate(
          {
            matchId,
            seq: updatedMatch.currentSeq,
          },
          {
            $set: {
              innings: updatedMatch.currentInnings,
              homeWinProbability: prediction.homeWinProbability,
              awayWinProbability: prediction.awayWinProbability,
              predictedWinner: prediction.predictedWinner,
              projectedScore: prediction.projectedScore,
              modelVersion: prediction.modelVersion,
            },
          },
          {
            returnDocument: "after",
            upsert: true,
            runValidators: true,
          },
        );

        broadcastPrediction(matchId, {
          ...prediction,
          _id: savedPrediction._id,
          createdAt: savedPrediction.createdAt,
        });
      }
    } catch (error) {
      console.error("Prediction update failed:", error.message);
    }

    // Award points for fan predictions after match completion.
    try {
      const completedMatch = await Match.findOne({ matchId }).lean();

      if (completedMatch?.status === "completed") {
        const result = await scoreFanPredictions(matchId);

        console.log(
          `FAN PREDICTIONS: ${result.scoredCount} predictions scored`,
        );
      }
    } catch (error) {
      console.error("Fan prediction scoring failed:", error.message);
    }

    return savedBall;
  } finally {
    await session.endSession();
  }
}

async function getBalls(matchId, options = {}) {
  const match = await Match.findOne({ matchId });

  if (!match) {
    throw new Error("Match not found");
  }

  const { since, before, limit = 20 } = options;

  const query = { matchId };

  if (since !== undefined) {
    query.seq = { $gt: since };
  } else if (before !== undefined) {
    query.seq = { $lt: before };
  }

  const balls = await Ball.find(query)
    .sort({ seq: since !== undefined ? 1 : -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = balls.length > limit;

  if (hasMore) {
    balls.pop();
  }

  if (before !== undefined || (since === undefined && before === undefined)) {
    balls.reverse();
  }

  return {
    balls,
    hasMore,
  };
}
module.exports = {
  addBall,
  getBalls,
};
