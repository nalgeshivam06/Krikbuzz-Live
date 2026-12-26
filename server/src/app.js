const express = require("express");
const cors = require("cors");

const matchRoutes = require("./modules/matches/matchRoutes");
const predictionRoutes = require("./modules/predictions/predictionRoutes");
const aiRoutes = require("./modules/ai/aiRoutes");
const chatRoutes = require("./modules/chat/chatRoutes");
const authRoutes = require("./modules/auth/authRoutes");
const leaderboardRoutes = require("./modules/leaderboard/leaderboardRoutes");

const errorHandler = require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Krikbuzz Live API is running",
  });
});

app.use("/api/matches", matchRoutes);
app.use("/api/predictions", predictionRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/leaderboard", leaderboardRoutes);

// Centralized error handler — must be registered last
app.use(errorHandler);

module.exports = app;