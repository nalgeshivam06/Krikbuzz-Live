const mongoose = require("mongoose");

const fanPredictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    cycleId: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    predictedResult: {
      type: String,
      enum: ["home", "away", "tie"],
      required: true,
    },

    pointsAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },

    isScored: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

fanPredictionSchema.index(
  { matchId: 1, cycleId: 1, userId: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "FanPrediction",
  fanPredictionSchema
);