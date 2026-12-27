
const Match = require("../models/Match");
const { addBall } = require("../services/ballService");
const {
  resetLiveDemoMatch,
} = require("../services/demoMatchService");

let simulatorTimer = null;
let isGenerating = false;

const BALL_INTERVAL = 3000;

let activeMatchId = "demo";

async function generateNextBall(matchId = activeMatchId) {
  if (isGenerating) return null;

  isGenerating = true;

  try {
    const match = await Match.findOne({ matchId });

    if (!match) {
      throw new Error("Match not found");
    }

    if (match.status === "completed") {
      if (matchId !== "demo") {
        throw new Error("This match has already completed");
      }

      await resetLiveDemoMatch(matchId);
      return null;
    }

    if (match.status !== "live") {
      throw new Error("Match is not live");
    }

    const legalBalls = match.score.legalBalls;
    const players = match.currentPlayers;

    const outcomes = [0, 1, 1, 2, 2, 3, 4, 4, 6];
    const isWicket = Math.random() < 0.10;

    const runs = isWicket
      ? 0
      : outcomes[Math.floor(Math.random() * outcomes.length)];

    const dismissalTypes = ["bowled", "caught", "lbw"];

    const wicketKind = isWicket
      ? dismissalTypes[
          Math.floor(Math.random() * dismissalTypes.length)
        ]
      : null;

    const ballData = {
      innings: match.currentInnings,
      over: Math.floor(legalBalls / 6),
      ballInOver: (legalBalls % 6) + 1,
      batter: players.striker,
      bowler: players.bowler,
      runs: {
        batter: runs,
        completed: runs === 4 || runs === 6 ? 0 : runs,
      },
      extras: {
        wide: 0,
        noBall: 0,
        bye: 0,
        legBye: 0,
        penalty: 0,
      },
      wicket: {
        isWicket,
        playerOut: isWicket ? players.striker : null,
        dismissedPlayerRole: isWicket ? "striker" : null,
        kind: wicketKind,
      },
      commentary: isWicket
        ? `OUT! ${players.striker} is ${wicketKind}!`
        : runs === 0
          ? "Dot ball! Good bowling."
          : `${runs} run${runs > 1 ? "s" : ""} scored!`,
    };

    const ball = await addBall(matchId, ballData);

    console.log(
      `SIMULATOR: ${matchId} | Innings ${ball.innings}, Ball ${ball.seq} generated`
    );

    return ball;
  } catch (error) {
    console.error("SIMULATOR ERROR:", error.message);
    throw error;
  } finally {
    isGenerating = false;
  }
}

function startSimulator(matchId = "demo") {
  if (simulatorTimer) {
    console.log("Simulator is already running");
    return;
  }

  activeMatchId = matchId;

  console.log(`Simulator started for match: ${activeMatchId}`);

  simulatorTimer = setInterval(() => {
    generateNextBall(activeMatchId).catch(() => {});
  }, BALL_INTERVAL);
}

function stopSimulator() {
  if (!simulatorTimer) return;

  clearInterval(simulatorTimer);
  simulatorTimer = null;

  console.log("Demo match simulator stopped");
}

module.exports = {
  startSimulator,
  stopSimulator,
  generateNextBall,
};
