
const Match = require("../../matches/models/Match");
const Ball = require("../../matches/models/Ball");

async function getMatchContext(matchId) {
  const match = await Match.findOne({ matchId }).lean();

  if (!match) {
    const error = new Error("Match not found");
    error.statusCode = 404;
    throw error;
  }

  const recentBalls = await Ball.find({ matchId })
    .sort({ seq: -1 })
    .limit(12)
    .lean();

  const battingTeamKey =
    match.currentInnings % 2 === 1 ? "home" : "away";

  const bowlingTeamKey =
    battingTeamKey === "home" ? "away" : "home";

  const battingTeam = match.teams[battingTeamKey];
  const bowlingTeam = match.teams[bowlingTeamKey];

  const runsNeeded = match.target
    ? Math.max(0, match.target - match.score.runs)
    : null;

  const ballsPerInnings =
    match.format === "T20" ? 120 :
    match.format === "ODI" ? 300 :
    null;

  const ballsRemaining =
    ballsPerInnings !== null
      ? Math.max(0, ballsPerInnings - match.score.legalBalls)
      : null;

  return {
    matchId: match.matchId,
    title: match.title,
    format: match.format,
    status: match.status,
    innings: match.currentInnings,

    teams: {
      home: match.teams.home,
      away: match.teams.away,
    },

    battingTeam,
    bowlingTeam,

    score: {
      runs: match.score.runs,
      wickets: match.score.wickets,
      legalBalls: match.score.legalBalls,
      overs: `${Math.floor(match.score.legalBalls / 6)}.${match.score.legalBalls % 6}`,
      runRate: match.score.runRate,
    },

    target: match.target,
    runsNeeded,
    ballsRemaining,

    inningsScores: match.inningsScores,

    currentPlayers: {
      striker: match.currentPlayers?.striker,
      nonStriker: match.currentPlayers?.nonStriker,
      bowler: match.currentPlayers?.bowler,
    },

    recentDeliveries: recentBalls.reverse().map((ball) => ({
      over: ball.over,
      ball: ball.ballInOver,
      batter: ball.batter,
      bowler: ball.bowler,
      runs: ball.runs.total,
      batterRuns: ball.runs.batter,
      extras: ball.extras,
      wicket: ball.wicket.isWicket,
      wicketKind: ball.wicket.kind,
      commentary: ball.commentary,
    })),
  };
}

module.exports = { getMatchContext };
