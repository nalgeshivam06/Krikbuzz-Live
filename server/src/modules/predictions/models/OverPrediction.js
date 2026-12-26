const mongoose = require("mongoose");

const overPredictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    cycleId: {
      type: Number,
      required: true,
      min: 1,
    },
    innings: {
      type: Number,
      required: true,
      min: 1,
    },
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    bucket: {
      type: String,
      enum: ["0-5", "6-10", "11+"],
      required: true,
    },
    actualRuns: {
      type: Number,
      default: null,
      min: 0,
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

overPredictionSchema.index(
  { matchId: 1, cycleId: 1, innings: 1, over: 1, userId: 1 },
  { unique: true }
);

module.exports = mongoose.model("OverPrediction", overPredictionSchema);