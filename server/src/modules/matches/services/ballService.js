
const mongoose = require("mongoose");

const Match = require("../models/Match");
const Ball = require("../models/Ball");

const {
  updateScore,
  calculateBallScore,
  normalizeExtras,
  isInningsComplete,
} = require("./scoringEngine");

const { broadcastBall } = require("../websocket/wsManager");

const {
  updatePlayerPositions,
  rotateBowler,
  updateBowlingFigures,
} = require("./playerService");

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
      const normalizedExtras = normalizeExtras(ballData.extras);

      const normalizedBallData = {
        ...ballData,
        extras: normalizedExtras,
      };

      const nextSeq = match.currentSeq + 1;

      const nextScore = updateScore(match.score, normalizedBallData);

      const inningsCompleted = isInningsComplete(
        nextScore,
        20,
        match.currentInnings === 2 ? match.target : null
      );

      const currentPlayers = match.currentPlayers ?? {
        striker: "Rohit Sharma",
        nonStriker: "Shubman Gill",
        bowler: "Mitchell Starc",
        battingOrder: [
          "Rohit Sharma",
          "Shubman Gill",
          "Virat Kohli",
          "Shreyas Iyer",
          "KL Rahul",
          "Hardik Pandya",
          "Ravindra Jadeja",
          "Axar Patel",
          "Kuldeep Yadav",
          "Jasprit Bumrah",
          "Mohammed Siraj",
        ],
        nextBatterIndex: 2,
      };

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

        // Ensure another batter is available unless this is the 10th wicket.
        const nextBatterIndex = currentPlayers.nextBatterIndex ?? 2;

        if (
          match.score.wickets < 9 &&
          !currentPlayers.battingOrder?.[nextBatterIndex]
        ) {
          throw new Error("No incoming batter available");
        }
      }

      // 4. Update batter positions and bowling figures.
      let nextPlayers = updatePlayerPositions(
        currentPlayers,
        normalizedBallData,
        result.isLegalDelivery,
        nextScore.legalBalls
      );

      nextPlayers.bowlingFigures = updateBowlingFigures(
        nextPlayers,
        normalizedBallData,
        result.isLegalDelivery
      );

      // Select a new bowler after every completed over.
      if (
        !inningsCompleted &&
        result.isLegalDelivery &&
        nextScore.legalBalls > 0 &&
        nextScore.legalBalls % 6 === 0
      ) {
        nextPlayers = rotateBowler(nextPlayers);
      }

      // 5. Create the ball record.
      const [ball] = await Ball.create(
        [
          {
            ...normalizedBallData,
            matchId,
            seq: nextSeq,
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
        { session }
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

      // 7. Handle innings completion.
      if (inningsCompleted) {
        match.inningsScores.push({
          innings: match.currentInnings,
          battingTeam:
            match.currentInnings === 1
              ? match.teams.home.name
              : match.teams.away.name,
          runs: nextScore.runs,
          wickets: nextScore.wickets,
          legalBalls: nextScore.legalBalls,
          runRate: nextScore.runRate,
        });

        if (match.currentInnings === 1) {
          // Start the second innings.
          match.currentInnings = 2;
          match.target = nextScore.runs + 1;

          match.score = {
            runs: 0,
            wickets: 0,
            legalBalls: 0,
            runRate: 0,
          };

          // Australia's batting lineup.
          match.currentPlayers = {
            striker: "David Warner",
            nonStriker: "Travis Head",
            bowler: "Jasprit Bumrah",

            battingOrder: [
              "David Warner",
              "Travis Head",
              "Mitchell Marsh",
              "Steve Smith",
              "Marnus Labuschagne",
              "Glenn Maxwell",
              "Josh Inglis",
              "Pat Cummins",
              "Mitchell Starc",
              "Adam Zampa",
              "Josh Hazlewood",
            ],

            nextBatterIndex: 2,

            // India's bowling lineup.
            bowlingOrder: [
              "Jasprit Bumrah",
              "Mohammed Siraj",
              "Ravindra Jadeja",
              "Axar Patel",
              "Kuldeep Yadav",
              "Hardik Pandya",
            ],

            bowlingFigures: [],
            nextBowlerIndex: 1,
          };
        } else {
          // Both innings are complete.
          match.status = "completed";
        }
      }

      await match.save({ session });

      savedBall = ball;
    });

    // Broadcast only after the transaction succeeds.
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
