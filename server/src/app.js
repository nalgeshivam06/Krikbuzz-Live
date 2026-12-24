
const express = require("express");
const cors = require("cors");
const matchRoutes = require("./modules/matches/matchRoutes");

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
module.exports = app;
