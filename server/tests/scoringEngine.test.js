
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  calculateBallScore,
  calculateRunRate,
  calculateOvers,
  updateScore,
  isInningsComplete,
} = require("../src/modules/matches/services/scoringEngine");

test("normal delivery counts as one legal ball", () => {
  const result = calculateBallScore({
    runs: { batter: 1 },
  });

  assert.equal(result.totalRuns, 1);
  assert.equal(result.isLegalDelivery, true);
});

test("boundary scores four runs", () => {
  const result = calculateBallScore({
    runs: { batter: 4 },
  });

  assert.equal(result.totalRuns, 4);
  assert.equal(result.isLegalDelivery, true);
});

test("wide adds extras without counting a legal ball", () => {
  const result = calculateBallScore({
    runs: { batter: 0 },
    extras: { wide: 1 },
  });

  assert.equal(result.totalRuns, 1);
  assert.equal(result.isLegalDelivery, false);
});

test("no-ball adds penalty and does not count as legal", () => {
  const result = calculateBallScore({
    runs: { batter: 1 },
    extras: { noBall: 1 },
  });

  assert.equal(result.totalRuns, 2);
  assert.equal(result.isLegalDelivery, false);
});

test("bye runs count as extras on a legal delivery", () => {
  const result = calculateBallScore({
    runs: { batter: 0 },
    extras: { bye: 2 },
  });

  assert.equal(result.totalRuns, 2);
  assert.equal(result.isLegalDelivery, true);
});

test("wicket increments wicket count and legal ball count", () => {
  const score = updateScore(
    { runs: 10, wickets: 0, legalBalls: 5 },
    {
      runs: { batter: 0 },
      wicket: { isWicket: true, kind: "bowled" },
    }
  );

  assert.equal(score.wickets, 1);
  assert.equal(score.legalBalls, 6);
  assert.equal(score.overs, "1.0");
});

test("wide does not increase legal ball count", () => {
  const score = updateScore(
    { runs: 10, wickets: 0, legalBalls: 5 },
    {
      runs: { batter: 0 },
      extras: { wide: 1 },
    }
  );

  assert.equal(score.runs, 11);
  assert.equal(score.legalBalls, 5);
  assert.equal(score.overs, "0.5");
});

test("overs are calculated using legal balls only", () => {
  assert.equal(calculateOvers(0), "0.0");
  assert.equal(calculateOvers(6), "1.0");
  assert.equal(calculateOvers(17), "2.5");
});

test("run rate is calculated correctly", () => {
  assert.equal(calculateRunRate(30, 10), 18);
  assert.equal(calculateRunRate(0, 0), 0);
});

test("innings completes when ten wickets fall", () => {
  assert.equal(
    isInningsComplete({
      runs: 100,
      wickets: 10,
      legalBalls: 100,
    }),
    true
  );
});

test("innings completes when overs are exhausted", () => {
  assert.equal(
    isInningsComplete({
      runs: 150,
      wickets: 4,
      legalBalls: 120,
    }),
    true
  );
});

test("innings completes when target is reached", () => {
  assert.equal(
    isInningsComplete(
      { runs: 151, wickets: 4, legalBalls: 100 },
      20,
      151
    ),
    true
  );
});

test("invalid negative runs are rejected", () => {
  assert.throws(
    () =>
      calculateBallScore({
        runs: { batter: -1 },
      }),
    /non-negative integers/
  );
});

test("bowled dismissal on a no-ball is rejected", () => {
  assert.throws(
    () =>
      calculateBallScore({
        runs: { batter: 0 },
        extras: { noBall: 1 },
        wicket: { isWicket: true, kind: "bowled" },
      }),
    /not allowed on a no-ball/
  );
});
