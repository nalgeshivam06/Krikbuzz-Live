const test = require("node:test");
const assert = require("node:assert/strict");

const { buildInningsFacts } = require("../src/modules/ai/services/inningsSummaryService");

test("innings facts aggregate batter, bowler, score and key moments from stored deliveries", () => {
  const facts = buildInningsFacts([
    {
      batter: "A Batter",
      bowler: "A Bowler",
      runs: { batter: 4, total: 4 },
      extras: {},
      wicket: { isWicket: false },
      isLegalDelivery: true,
      over: 0,
      ballInOver: 1,
    },
    {
      batter: "A Batter",
      bowler: "A Bowler",
      runs: { batter: 6, total: 6 },
      extras: {},
      wicket: { isWicket: false },
      isLegalDelivery: true,
      over: 0,
      ballInOver: 2,
    },
    {
      batter: "Second Batter",
      bowler: "A Bowler",
      runs: { batter: 0, total: 0 },
      extras: {},
      wicket: { isWicket: true, kind: "bowled" },
      isLegalDelivery: true,
      over: 0,
      ballInOver: 3,
    },
  ]);

  assert.equal(facts.totalRuns, 10);
  assert.equal(facts.wickets, 1);
  assert.equal(facts.legalBalls, 3);
  assert.equal(facts.boundaries, 2);
  assert.deepEqual(facts.topBatters[0], {
    name: "A Batter",
    runs: 10,
    balls: 2,
    fours: 1,
    sixes: 1,
  });
  assert.equal(facts.topBowlers[0].name, "A Bowler");
  assert.equal(facts.topBowlers[0].wickets, 1);
  assert.equal(facts.keyMoments.length, 3);
});
