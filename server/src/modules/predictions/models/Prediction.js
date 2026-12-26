
const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    innings: {
      type: Number,
      required: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    homeWinProbability: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    awayWinProbability: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    predictedWinner: {
      type: String,
      default: null,
    },
    projectedScore: {
      type: Number,
      default: null,
    },
    modelVersion: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

predictionSchema.index(
  { matchId: 1, seq: -1 },
  { unique: true }
);

module.exports = mongoose.model("Prediction", predictionSchema);
