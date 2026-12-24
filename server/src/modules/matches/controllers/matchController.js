
const {
  getAllMatches,
  getMatchById,
} = require("../services/matchService");
const { getBalls } = require("../services/ballService");

// GET /api/matches
async function getMatches(req, res) {
  try {
    const matches = await getAllMatches();

    return res.status(200).json({
      success: true,
      count: matches.length,
      matches,
    });
  } catch (error) {
    console.error("Get matches error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch matches",
    });
  }
}

// GET /api/matches/:id
async function getMatch(req, res) {
  try {
    const match = await getMatchById(req.params.id);

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found",
      });
    }

    return res.status(200).json({
      success: true,
      match,
    });
  } catch (error) {
    console.error("Get match error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch match",
    });
  }
}


async function getMatchBalls(req, res) {
  try {
    const { id } = req.params;
    const since = Number(req.query.since ?? 0);

    if (!Number.isSafeInteger(since) || since < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid sequence number",
      });
    }

    const balls = await getBalls(id, since);

    return res.status(200).json({
      success: true,
      count: balls.length,
      balls,
    });
  } catch (error) {
    const isNotFound = error.message === "Match not found";

    return res.status(isNotFound ? 404 : 500).json({
      success: false,
      message: isNotFound ? error.message : "Failed to fetch balls",
    });
  }
}


module.exports = {
  getMatches,
  getMatch,
  getMatchBalls,
};
