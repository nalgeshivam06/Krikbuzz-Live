const Match = require("../models/Match");
const { createInningsPlayers } = require("./inningsService");

async function resetLiveDemoMatch(matchId) {
  if (matchId !== "demo-live") {
    throw new Error("Reset is only allowed for demo-live");
  }

  const match = await Match.findOne({ matchId });

  if (!match) {
    throw new Error("Live demo match not found");
  }
  match.cycleId = (match.cycleId || 1) + 1;

  match.overPredictionLock = {
    cycleId: null,
    innings: null,
    over: null,
    lockedAt: null,
  };

  match.status = "live";
  match.currentInnings = 1;

  match.score = {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    runRate: 0,
  };

  match.inningsScores = [];
  match.target = null;
  match.result = null;
  match.winner = null;

  match.currentPlayers = createInningsPlayers(match.lineups, 1);

  // Preserve currentSeq and historical ball records.
  await match.save();

  console.log("Live demo match reset for a new cycle");

  return match;
}

module.exports = {
  resetLiveDemoMatch,
};
