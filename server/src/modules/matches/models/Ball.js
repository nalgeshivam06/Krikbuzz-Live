const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema(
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
      default: 1,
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

    batter: {
      type: String,
      required: true,
    },

    bowler: {
      type: String,
      required: true,
    },

    runs: {
      batter: {
        type: Number,
        default: 0,
        min: 0,
      },
      extras: {
        type: Number,
        default: 0,
        min: 0,
      },
      total: {
        type: Number,
        required: true,
        min: 0,
      },
      completed: {
        type: Number,
        default: 0,
        min: 0,
        validate: {
          validator: Number.isInteger,
          message: "Completed runs must be an integer",
        },
      },
    },

    extras: {
      wide: {
        type: Number,
        default: 0,
        min: 0,
      },
      noBall: {
        type: Number,
        default: 0,
        min: 0,
      },
      bye: {
        type: Number,
        default: 0,
        min: 0,
      },
      legBye: {
        type: Number,
        default: 0,
        min: 0,
      },
      penalty: {
        type: Number,
        default: 0,
        min: 0,
      },

      // Legacy fields for historical delivery compatibility.
      type: {
        type: String,
        enum: ["none", "wide", "noBall", "bye", "legBye", "penalty"],
        default: undefined,
      },
      runs: {
        type: Number,
        min: 0,
        default: undefined,
      },
    },

    wicket: {
      isWicket: {
        type: Boolean,
        default: false,
      },

      playerOut: {
        type: String,
        default: null,
      },

      kind: {
        type: String,
        enum: [
          "bowled",
          "caught",
          "lbw",
          "runOut",
          "stumped",
          "hitWicket",
          "hitBallTwice",
          "obstructingField",
        ],
        default: null,
      },

      dismissedPlayerRole: {
        type: String,
        enum: ["striker", "nonStriker"],
        default: null,
      },

      battersCrossed: {
        type: Boolean,
        default: false,
      },
    },

    isLegalDelivery: {
      type: Boolean,
      required: true,
    },

    commentary: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

// Every delivery sequence must be unique within a match.
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

module.exports = mongoose.model("Ball", ballSchema);
