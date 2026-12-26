const express = require("express");
const { askMatch } = require("./controllers/aiController");

const router = express.Router();

router.post("/:matchId/ask", askMatch);

module.exports = router;