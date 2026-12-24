
const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },

    seq: {
      type: Number,
      required: true,
      min: 1,
    },

    innings: {
      type: Number,
      required: true,
      min: 1,
      max: 4,
    },

    over: {
      type: Number,
      required: true,
      min: 0,
    },

    ballInOver: {
      type: Number,
      required: true,
      min: 1,
    },

    batter: String,
    bowler: String,

    runs: {
      batter: { type: Number, default: 0, min: 0 },
      extras: { type: Number, default: 0, min: 0 },
      total: { type: Number, required: true, min: 0 },
    },

    extras: {
      type: {
        type: String,
        enum: ["none", "wide", "noBall", "bye", "legBye", "penalty"],
        default: "none",
      },
      runs: { type: Number, default: 0, min: 0 },
    },

    wicket: {
      isWicket: { type: Boolean, default: false },
      playerOut: String,
      kind: {
        type: String,
        enum: [
          "bowled",
          "caught",
          "lbw",
          "runOut",
          "stumped",
          "hitWicket",
          "retiredOut",
        ],
      },
    },

    isLegalDelivery: {
      type: Boolean,
      required: true,
    },

    commentary: String,
  },
  { timestamps: true }
);


ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

module.exports = mongoose.model("Ball", ballSchema);
