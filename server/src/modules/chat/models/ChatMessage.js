
const mongoose = require("mongoose");

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },

    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 24,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 300,
    },

    // Reserved for future authenticated chat users.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    isModerated: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Efficient chronological history retrieval.
chatMessageSchema.index({ matchId: 1, createdAt: -1 });

module.exports = mongoose.model("ChatMessage", chatMessageSchema);
