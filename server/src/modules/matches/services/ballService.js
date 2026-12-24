
const mongoose = require("mongoose");

const Match = require("../models/Match");
const Ball = require("../models/Ball");

const {
  updateScore,
  calculateBallScore,
  isInningsComplete,
} = require("./scoringEngine");
const { broadcastBall } = require("../websocket/wsManager");
const { updatePlayerPositions } = require("./playerService");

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

      const nextPlayers = updatePlayerPositions(
        currentPlayers,
        ballData,
        result.isLegalDelivery,
        nextScore.legalBalls
      );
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
      match.currentPlayers = nextPlayers;
      if (inningsCompleted) {
        // Save the completed innings.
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
          };
        } else {
          // Both innings are complete.
          match.status = "completed";
        }
      }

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
