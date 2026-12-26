
const Match = require("../models/Match");
const { addBall } = require("../services/ballService");
const {
  resetLiveDemoMatch,
} = require("../services/demoMatchService");

let simulatorTimer = null;
let isGenerating = false;

const BALL_INTERVAL = 3000;

let activeMatchId = "demo-live";

async function generateNextBall() {
  if (isGenerating) return;

  isGenerating = true;

  try {
    const match = await Match.findOne({
      matchId: activeMatchId,
    });

    if (!match) {
      console.log("SIMULATOR STOP: Match not found");
      stopSimulator();
      return;
    }

    // Start a fresh cycle after the previous match completes.
    if (match.status === "completed") {
      if (activeMatchId !== "demo-live") {
        stopSimulator();
        return;
      }

      await resetLiveDemoMatch(activeMatchId);
      return;
    }

    if (match.status !== "live") {
      console.log("SIMULATOR STOP REASON:", {
        status: match.status,
        matchId: activeMatchId,
      });

      stopSimulator();
      return;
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

    const ball = await addBall(activeMatchId, ballData);

    console.log(
      `SIMULATOR: ${activeMatchId} | Innings ${ball.innings}, Ball ${ball.seq} generated`
    );
  } catch (error) {
    console.error("SIMULATOR ERROR:", error.message);
  } finally {
    isGenerating = false;
  }
}

function startSimulator(matchId = "demo-live") {
  if (simulatorTimer) {
    console.log("Simulator is already running");
    return;
  }

  activeMatchId = matchId;

  console.log(`Simulator started for match: ${activeMatchId}`);

  simulatorTimer = setInterval(
    generateNextBall,
    BALL_INTERVAL
  );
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
};
