const Match = require("../models/Match");
const { addBall } = require("../services/ballService");

let simulatorTimer = null;
let isGenerating = false;

const DEMO_MATCH_ID = "demo";
const BALL_INTERVAL = 3000;

// async function generateNextBall() {
//   if (isGenerating) return;

//   isGenerating = true;

//   try {
//     // Temporary delivery generator.
//     const ballData = {
//       innings: 1,
//       over: 0,
//       ballInOver: 1,
//       batter: "Rohit Sharma",
//       bowler: "Mitchell Starc",
//       runs: {
//         batter: 1,
//       },
//       extras: {
//         type: "none",
//         runs: 0,
//       },
//       wicket: {
//         isWicket: false,
//       },
//       commentary: "Rohit rotates the strike!",
//     };

//     const ball = await addBall(DEMO_MATCH_ID, ballData);

//     console.log(
//       `SIMULATOR: Ball ${ball.seq} generated successfully`
//     );
//   } catch (error) {
//     console.error("SIMULATOR ERROR:", error.message);
//   } finally {
//     isGenerating = false;
//   }
// }

async function generateNextBall() {
  if (isGenerating) return;

  isGenerating = true;

  try {
    const match = await Match.findOne({
      matchId: DEMO_MATCH_ID,
    });

    if (!match || match.status !== "live") {
      return;
    }

    const legalBalls = match.score.legalBalls;

    const outcomes = [0, 1, 1, 2, 2, 3, 4, 4, 6];

    const runs = outcomes[
      Math.floor(Math.random() * outcomes.length)
    ];

    const ballData = {
      innings: match.currentInnings,
      over: Math.floor(legalBalls / 6),
      ballInOver: (legalBalls % 6) + 1,
      batter: "Rohit Sharma",
      bowler: "Mitchell Starc",
      runs: {
        batter: runs,
      },
      extras: {
        type: "none",
        runs: 0,
      },
      wicket: {
        isWicket: false,
      },
      commentary: runs === 0
        ? "Dot ball! Good bowling."
        : `${runs} run${runs > 1 ? "s" : ""} scored!`,
    };

    const ball = await addBall(DEMO_MATCH_ID, ballData);

    console.log(
      `SIMULATOR: Ball ${ball.seq} generated successfully`
    );
  } catch (error) {
    console.error("SIMULATOR ERROR:", error.message);
  } finally {
    isGenerating = false;
  }
}

function startSimulator() {
  if (simulatorTimer) {
    console.log("Simulator is already running");
    return;
  }

  console.log("Demo match simulator started");

  simulatorTimer = setInterval(generateNextBall, BALL_INTERVAL);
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