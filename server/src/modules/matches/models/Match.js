
const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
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

    target: {
      type: Number,
      default: null,
    },

    currentSeq: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Match", matchSchema);
