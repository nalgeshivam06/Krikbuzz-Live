
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  updatePlayerPositions,
  rotateBowler,
  updateBowlingFigures,
} = require("../src/modules/matches/services/playerService");

const {
  getBattingTeamKey,
  createInningsPlayers,
} = require("../src/modules/matches/services/inningsService");

const players = {
  striker: "Rohit",
  nonStriker: "Kohli",
  bowler: "Starc",
  battingOrder: ["Rohit", "Kohli", "Gill", "Iyer"],
  nextBatterIndex: 2,
  bowlingOrder: ["Starc", "Cummins", "Hazlewood"],
  bowlingFigures: [],
  nextBowlerIndex: 1,
};

test("odd completed runs rotate strike", () => {
  const result = updatePlayerPositions(
    players,
    { runs: { completed: 1 } },
    true,
    1
  );

  assert.equal(result.striker, "Kohli");
  assert.equal(result.nonStriker, "Rohit");
});

test("even completed runs do not rotate strike", () => {
  const result = updatePlayerPositions(
    players,
    { runs: { completed: 2 } },
    true,
    1
  );

  assert.equal(result.striker, "Rohit");
  assert.equal(result.nonStriker, "Kohli");
});

test("strike rotates at the end of a completed over", () => {
  const result = updatePlayerPositions(
    players,
    { runs: { completed: 0 } },
    true,
    6
  );

  assert.equal(result.striker, "Kohli");
  assert.equal(result.nonStriker, "Rohit");
});

test("dismissed striker is replaced by next batter", () => {
  const result = updatePlayerPositions(
    players,
    {
      runs: { completed: 0 },
      wicket: {
        isWicket: true,
        kind: "bowled",
        playerOut: "Rohit",
      },
    },
    true,
    1
  );

  assert.equal(result.striker, "Gill");
  assert.equal(result.nonStriker, "Kohli");
  assert.equal(result.nextBatterIndex, 3);
});

test("dismissed non-striker is replaced by next batter", () => {
  const result = updatePlayerPositions(
    players,
    {
      runs: { completed: 0 },
      wicket: {
        isWicket: true,
        kind: "runOut",
        playerOut: "Kohli",
      },
    },
    true,
    1
  );

  assert.equal(result.striker, "Rohit");
  assert.equal(result.nonStriker, "Gill");
});

test("missing dismissed player is rejected", () => {
  assert.throws(
    () =>
      updatePlayerPositions(
        players,
        {
          wicket: { isWicket: true, kind: "bowled" },
        },
        true,
        1
      ),
    /Dismissed player is required/
  );
});

test("bowler rotates after a completed over", () => {
  const result = rotateBowler(players, "T20");

  assert.equal(result.bowler, "Cummins");
  assert.equal(result.nextBowlerIndex, 2);
});

test("bowling figures count only legal deliveries", () => {
  const result = updateBowlingFigures(
    players,
    { bowler: "Starc" },
    false
  );

  assert.equal(result[0].player, "Starc");
  assert.equal(result[0].legalBalls, 0);
});

test("legal deliveries increment bowler figures", () => {
  const result = updateBowlingFigures(
    players,
    { bowler: "Starc" },
    true
  );

  assert.equal(result[0].legalBalls, 1);
});

test("innings alternate between home and away", () => {
  assert.equal(getBattingTeamKey(1), "home");
  assert.equal(getBattingTeamKey(2), "away");
  assert.equal(getBattingTeamKey(3), "home");
});

test("new innings initializes the correct batting players", () => {
  const lineups = {
    home: {
      battingOrder: ["A", "B", "C"],
      bowlingOrder: ["X", "Y"],
    },
    away: {
      battingOrder: ["X", "Y", "Z"],
      bowlingOrder: ["A", "B"],
    },
  };

  const result = createInningsPlayers(lineups, 2);

  assert.equal(result.striker, "X");
  assert.equal(result.nonStriker, "Y");
  assert.equal(result.bowler, "A");
  assert.equal(result.nextBatterIndex, 2);
});

test("invalid innings lineup is rejected", () => {
  assert.throws(
    () => createInningsPlayers({}, 1),
    /Invalid batting lineup/
  );
});
