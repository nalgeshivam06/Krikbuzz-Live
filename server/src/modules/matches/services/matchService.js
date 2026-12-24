
const Match = require("../models/Match");

// Create a new match
async function createMatch(matchData) {
  return await Match.create(matchData);
}

// Get all matches
async function getAllMatches() {
  return await Match.find().sort({ createdAt: -1 });
}

// Get match by public match ID
async function getMatchById(matchId) {
  return await Match.findOne({ matchId });
}

// Create demo match if it doesn't already exist
async function createDemoMatch() {
  const existingMatch = await Match.findOne({ matchId: "demo" });

  if (existingMatch) {
    console.log("Demo match already exists");
    return existingMatch;
  }

  const demoMatch = await createMatch({
    matchId: "demo",
    title: "India vs Australia",
    format: "T20",
    status: "live",

    teams: {
      home: {
        name: "India",
        shortName: "IND",
      },
      away: {
        name: "Australia",
        shortName: "AUS",
      },
    },
  });

  console.log("Demo match created successfully");

  return demoMatch;
}

module.exports = {
  createMatch,
  getAllMatches,
  getMatchById,
  createDemoMatch,
};




