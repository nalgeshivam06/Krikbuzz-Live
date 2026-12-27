
const {
  getAllMatches,
  getMatchById,
} = require("../services/matchService");

const { getBalls } = require("../services/ballService");

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// GET /api/matches
async function getMatches(req, res, next) {
  try {
    const matches = await getAllMatches();

    return res.status(200).json({
      success: true,
      count: matches.length,
      matches,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/matches/:id
async function getMatch(req, res, next) {
  try {
    const match = await getMatchById(req.params.id);

    if (!match) {
      throw createError("Match not found", 404);
    }

    return res.status(200).json({
      success: true,
      match,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/matches/:id/scoreboard
async function getMatchScoreboard(req, res, next) {
  try {
    const match = await getMatchById(req.params.id);

    if (!match) {
      throw createError("Match not found", 404);
    }

    const battingTeamKey =
      match.currentInnings % 2 === 1 ? "home" : "away";

    const bowlingTeamKey =
      battingTeamKey === "home" ? "away" : "home";

    const scoreboard = {
      matchId: match.matchId,
      title: match.title,
      format: match.format,
      status: match.status,
      innings: match.currentInnings,

      battingTeam: match.teams[battingTeamKey],
      bowlingTeam: match.teams[bowlingTeamKey],

      score: match.score,
      overs: `${Math.floor(match.score.legalBalls / 6)}.${match.score.legalBalls % 6}`,
      target: match.target,

      currentPlayers: {
        striker: match.currentPlayers.striker,
        nonStriker: match.currentPlayers.nonStriker,
        bowler: match.currentPlayers.bowler,
      },

      inningsScores: match.inningsScores,
      updatedAt: match.updatedAt,
    };

    return res.status(200).json({
      success: true,
      scoreboard,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/matches/:id/summary
async function getMatchSummary(req, res, next) {
  try {
    const match = await getMatchById(req.params.id);
    if (!match) throw createError("Match not found", 404);
    return res.status(200).json({
      success: true,
      matchId: match.matchId,
      summaries: match.inningsSummaries || [],
    });
  } catch (error) {
    next(error);
  }
}


 // GET /api/matches/:id/summary
async function getMatchSummary(req, res, next) {
  try {
    const match = await getMatchById(req.params.id);
    if (!match) throw createError("Match not found", 404);
    return res.status(200).json({
      success: true,
      matchId: match.matchId,
      summaries: match.inningsSummaries || [],
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/matches/:id/balls
async function getMatchBalls(req, res, next) {
  try {
    const { id } = req.params;
    const { since, before, limit = "20" } = req.query;

    if (since !== undefined && before !== undefined) {
      throw createError("Use either since or before, not both", 400);
    }

    const parsedSince =
      since !== undefined ? Number(since) : undefined;

    const parsedBefore =
      before !== undefined ? Number(before) : undefined;

    const parsedLimit = Number(limit);

    if (
      (parsedSince !== undefined &&
        (!Number.isSafeInteger(parsedSince) || parsedSince < 0)) ||
      (parsedBefore !== undefined &&
        (!Number.isSafeInteger(parsedBefore) || parsedBefore < 1)) ||
      !Number.isSafeInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > 100
    ) {
      throw createError("Invalid pagination parameters", 400);
    }

    const result = await getBalls(id, {
      since: parsedSince,
      before: parsedBefore,
      limit: parsedLimit,
    });

    const { balls, hasMore } = result;

    return res.status(200).json({
      success: true,
      count: balls.length,
      balls,
      pagination: {
        limit: parsedLimit,
        since: parsedSince ?? null,
        before: parsedBefore ?? null,
        hasMore,
      },
    });
  } catch (error) {
    if (error.message === "Match not found") {
      error.statusCode = 404;
    }

    next(error);
  }
}

module.exports = {
  getMatches,
  getMatch,
  getMatchScoreboard,
  getMatchBalls,
  getMatchSummary,
};
