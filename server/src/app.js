
const express = require("express");
const cors = require("cors");
const matchRoutes = require("./modules/matches/matchRoutes");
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

// Centralized error handler — must be registered last
app.use(errorHandler);

module.exports = app;
