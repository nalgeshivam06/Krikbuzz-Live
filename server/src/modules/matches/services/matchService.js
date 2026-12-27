const Match = require("../models/Match");
const { resetLiveDemoMatch } = require("./demoMatchService");
const { createInningsPlayers } = require("./inningsService");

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

async function createMatch(matchData) {
  const initialPlayers = matchData.lineups
    ? createInningsPlayers(matchData.lineups, 1)
    : undefined;

  return Match.create({
    ...matchData,
    ...(initialPlayers && { currentPlayers: initialPlayers }),
  });
}

async function getAllMatches() {
  return Match.find().sort({ createdAt: -1 });
}

async function getMatchById(matchId) {
  return Match.findOne({ matchId });
}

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
      existingMatch.currentPlayers = createInningsPlayers(
        DEMO_LINEUPS,
        existingMatch.currentInnings || 1,
      );
      await existingMatch.save();
      console.log("Demo match lineups initialized");
    } else {
      console.log("Demo match already exists");
    }

    if (existingMatch.status === "completed") {
      console.log("Recovering completed demo match...");
      return resetLiveDemoMatch("demo");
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

module.exports = {
  createMatch,
  getAllMatches,
  getMatchById,
  createDemoMatch,
};
