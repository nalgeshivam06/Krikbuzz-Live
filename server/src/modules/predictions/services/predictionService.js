
const { getMatchRules } = require("../../matches/config/matchRules");

const MODEL_VERSION = "heuristic-v1";

const FORMAT_CONFIG = {
  T20: {
    parScore: 165,
    projectionScale: 18,
    expectedRunRate: 8.2,
    wicketScale: 0.65,
  },
  ODI: {
    parScore: 270,
    projectionScale: 35,
    expectedRunRate: 5.3,
    wicketScale: 0.45,
  },
};

function logistic(value) {
  return 1 / (1 + Math.exp(-value));
}

function getBattingTeamKey(innings) {
  return innings % 2 === 1 ? "home" : "away";
}

function calculateCompletedPrediction(match) {
  const homeRuns = match.inningsScores
    .filter((item) => item.innings % 2 === 1)
    .reduce((total, item) => total + item.runs, 0);

  const awayRuns = match.inningsScores
    .filter((item) => item.innings % 2 === 0)
    .reduce((total, item) => total + item.runs, 0);

  let homeWinProbability = 0.5;
  let awayWinProbability = 0.5;

  if (homeRuns > awayRuns) {
    homeWinProbability = 1;
    awayWinProbability = 0;
  } else if (awayRuns > homeRuns) {
    homeWinProbability = 0;
    awayWinProbability = 1;
  }

  return {
    homeWinProbability,
    awayWinProbability,
    predictedWinner:
      homeRuns === awayRuns
        ? null
        : homeRuns > awayRuns
          ? match.teams.home.name
          : match.teams.away.name,
  };
}

function calculateFirstInningsProbability(match, config) {
  const { maxOvers } = getMatchRules(match.format);

  const totalBalls = maxOvers * 6;
  const ballsRemaining = Math.max(
    0,
    totalBalls - match.score.legalBalls
  );

  const oversRemaining = ballsRemaining / 6;

  const currentRunRate =
    match.score.legalBalls > 0
      ? (match.score.runs * 6) / match.score.legalBalls
      : config.expectedRunRate;

  const projectedScore =
    match.score.runs + currentRunRate * oversRemaining;

  const battingTeamProbability = logistic(
    (projectedScore - config.parScore) / config.projectionScale
  );

  return {
    battingTeamProbability,
    projectedScore: Math.round(projectedScore),
  };
}

function calculateChaseProbability(match, config) {
  const { maxOvers } = getMatchRules(match.format);

  const totalBalls = maxOvers * 6;
  const ballsRemaining = Math.max(
    0,
    totalBalls - match.score.legalBalls
  );

  const runsNeeded = Math.max(0, match.target - match.score.runs);

  const wicketsRemaining = Math.max(0, 10 - match.score.wickets);

  if (runsNeeded === 0) {
    return 1;
  }

  if (ballsRemaining === 0 || wicketsRemaining === 0) {
    return 0;
  }

  const requiredRunRate = (runsNeeded * 6) / ballsRemaining;

  const expectedRunRate =
    config.expectedRunRate *
    (0.55 + (wicketsRemaining / 10) * config.wicketScale);

  return logistic(
    (expectedRunRate - requiredRunRate) / 1.5
  );
}

function calculatePrediction(match) {
  if (!match) {
    throw new Error("Match data is required");
  }

  if (!["T20", "ODI"].includes(match.format)) {
    throw new Error(
      "Predictions currently support T20 and ODI matches only"
    );
  }

  const config = FORMAT_CONFIG[match.format];

  let homeWinProbability;
  let awayWinProbability;
  let predictedWinner = null;
  let projectedScore = null;

  if (match.status === "completed") {
    const result = calculateCompletedPrediction(match);

    homeWinProbability = result.homeWinProbability;
    awayWinProbability = result.awayWinProbability;
    predictedWinner = result.predictedWinner;
  } else {
    const battingTeam = getBattingTeamKey(match.currentInnings);

    let battingTeamProbability;

    if (match.currentInnings === 1) {
      const result = calculateFirstInningsProbability(match, config);

      battingTeamProbability = result.battingTeamProbability;
      projectedScore = result.projectedScore;
    } else {
      battingTeamProbability = calculateChaseProbability(
        match,
        config
      );
    }

    const bowlingTeamProbability = 1 - battingTeamProbability;

    homeWinProbability =
      battingTeam === "home"
        ? battingTeamProbability
        : bowlingTeamProbability;

    awayWinProbability =
      battingTeam === "away"
        ? battingTeamProbability
        : bowlingTeamProbability;
  }

  homeWinProbability = Number(homeWinProbability.toFixed(4));
  awayWinProbability = Number(awayWinProbability.toFixed(4));

  if (match.status !== "completed") {
    predictedWinner =
      homeWinProbability >= awayWinProbability
        ? match.teams.home.name
        : match.teams.away.name;
  }

  return {
    matchId: match.matchId,
    format: match.format,
    status: match.status,
    innings: match.currentInnings,
    homeTeam: match.teams.home.name,
    awayTeam: match.teams.away.name,
    homeWinProbability,
    awayWinProbability,
    predictedWinner,
    projectedScore,
    modelVersion: MODEL_VERSION,
    calculatedAt: new Date(),
  };
}

module.exports = {
  calculatePrediction,
};
