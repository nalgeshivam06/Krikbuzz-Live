const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    cycleId: {
      type: Number,
      default: 1,
      min: 1,
    },
    overPredictionLock: {
      cycleId: {
        type: Number,
        default: null,
      },
      innings: {
        type: Number,
        default: null,
      },
      over: {
        type: Number,
        default: null,
      },
      lockedAt: {
        type: Date,
        default: null,
      },
    },

    title: {
      type: String,
      required: true,
    },

    format: {
      type: String,
      enum: ["T20", "ODI", "TEST"],
      default: "T20",
    },

    status: {
      type: String,
      enum: ["scheduled", "live", "completed"],
      default: "scheduled",
    },
    result: {
      type: String,
      enum: ["home", "away", "tie"],
      default: null,
    },

    winner: {
      type: String,
      default: null,
    },

    teams: {
      home: {
        name: { type: String, required: true },
        shortName: { type: String, required: true },
      },
      away: {
        name: { type: String, required: true },
        shortName: { type: String, required: true },
      },
    },

    currentInnings: {
      type: Number,
      default: 1,
      min: 1,
      max: 4,
    },

    score: {
      runs: { type: Number, default: 0, min: 0 },
      wickets: { type: Number, default: 0, min: 0 },
      legalBalls: { type: Number, default: 0, min: 0 },
      runRate: { type: Number, default: 0, min: 0 },
    },

    inningsScores: {
      type: [
        {
          innings: {
            type: Number,
            required: true,
          },
          battingTeam: {
            type: String,
            required: true,
          },
          runs: {
            type: Number,
            default: 0,
          },
          wickets: {
            type: Number,
            default: 0,
          },
          legalBalls: {
            type: Number,
            default: 0,
          },
          runRate: {
            type: Number,
            default: 0,
          },
        },
      ],
      default: [],
    },


    inningsSummaries: {
      type: [
        {
          innings: { type: Number, required: true },
          cycleId: { type: Number, required: true },
          battingTeam: { type: String, required: true },
          score: { type: String, required: true },
          overs: { type: String, required: true },
          highlights: { type: [String], default: [] },
          narrative: { type: String, default: "" },
          generatedBy: { type: String, enum: ["gemini", "local"], default: "local" },
          generatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },

    target: {
      type: Number,
      default: null,
    },
    lineups: {
      home: {
        battingOrder: {
          type: [String],
          default: [],
        },
        bowlingOrder: {
          type: [String],
          default: [],
        },
      },

      away: {
        battingOrder: {
          type: [String],
          default: [],
        },
        bowlingOrder: {
          type: [String],
          default: [],
        },
      },
    },

    currentPlayers: {
      striker: {
        type: String,
        default: "Rohit Sharma",
      },

      nonStriker: {
        type: String,
        default: "Shubman Gill",
      },

      bowler: {
        type: String,
        default: "Mitchell Starc",
      },

      battingOrder: {
        type: [String],
        default: [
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
      },

      nextBatterIndex: {
        type: Number,
        default: 2,
      },

      bowlingOrder: {
        type: [String],
        default: [
          "Mitchell Starc",
          "Pat Cummins",
          "Josh Hazlewood",
          "Adam Zampa",
          "Glenn Maxwell",
        ],
      },

      nextBowlerIndex: {
        type: Number,
        default: 1,
      },

      bowlingFigures: {
        type: [
          {
            player: {
              type: String,
              required: true,
            },
            legalBalls: {
              type: Number,
              default: 0,
            },
          },
        ],
        default: [],
      },
    },

    currentSeq: {
      type: Number,
      default: 0,
      min: 0,
    },
    predictionRevision: {
      type: Number,
      default: 0,
      min: 0,
    },
  },

  { timestamps: true },
);

module.exports = mongoose.model("Match", matchSchema);
