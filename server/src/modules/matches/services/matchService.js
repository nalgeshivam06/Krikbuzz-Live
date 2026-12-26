
const Match = require("../models/Match");
const { resetLiveDemoMatch } = require("./demoMatchService");

const DEMO_LINEUPS = {
  home: {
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
    bowlingOrder: [
      "Mitchell Starc",
      "Pat Cummins",
      "Josh Hazlewood",
      "Adam Zampa",
      "Glenn Maxwell",
    ],
  },

  away: {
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
    bowlingOrder: [
      "Jasprit Bumrah",
      "Mohammed Siraj",
      "Ravindra Jadeja",
      "Axar Patel",
      "Kuldeep Yadav",
      "Hardik Pandya",
    ],
  },
};

// Create a new match
async function createMatch(matchData) {
  const initialPlayers = matchData.lineups
    ? require("./inningsService").createInningsPlayers(
        matchData.lineups,
        1
      )
    : undefined;

  return await Match.create({
    ...matchData,
    ...(initialPlayers && { currentPlayers: initialPlayers }),
  });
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
    const hasLineups =
      existingMatch.lineups?.home?.battingOrder?.length &&
      existingMatch.lineups?.away?.battingOrder?.length &&
      existingMatch.lineups?.home?.bowlingOrder?.length &&
      existingMatch.lineups?.away?.bowlingOrder?.length;

    if (!hasLineups) {
      existingMatch.lineups = DEMO_LINEUPS;
      await existingMatch.save();
      console.log("Demo match lineups initialized");
    } else {
      console.log("Demo match already exists");
    }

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

    lineups: DEMO_LINEUPS,
  });

  console.log("Demo match created successfully");

  return demoMatch;
}
// Create a separate live match for continuous simulator demonstrations
async function createLiveDemoMatch() {
  const existingMatch = await Match.findOne({
    matchId: "demo-live",
  });

  if (existingMatch) {
    console.log("Live demo match already exists");

    if (existingMatch.status === "completed") {
      console.log("Recovering completed live demo match...");

      return await resetLiveDemoMatch("demo-live");
    }

    return existingMatch;
  }

  const liveMatch = await createMatch({
    matchId: "demo-live",
    title: "India vs Australia - Live Demo",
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

    lineups: DEMO_LINEUPS,
  });

  console.log("Live demo match created successfully");

  return liveMatch;
}
module.exports = {
  createMatch,
  getAllMatches,
  getMatchById,
  createDemoMatch,
  createLiveDemoMatch,
};
