const test = require("node:test");
const assert = require("node:assert/strict");

const {
  MATCH_RULES,
  getMatchRules,
} = require("../src/modules/matches/config/matchRules");

test("T20 rules are configured correctly", () => {
  const rules = getMatchRules("T20");

  assert.equal(rules.maxOvers, 20);
  assert.equal(rules.maxOversPerBowler, 4);
  assert.equal(rules.maxInnings, 2);
});

test("ODI rules are configured correctly", () => {
  const rules = getMatchRules("ODI");

  assert.equal(rules.maxOvers, 50);
  assert.equal(rules.maxOversPerBowler, 10);
  assert.equal(rules.maxInnings, 2);
});

test("Test match rules allow unlimited overs", () => {
  const rules = getMatchRules("TEST");

  assert.equal(rules.maxOvers, null);
  assert.equal(rules.maxOversPerBowler, null);
  assert.equal(rules.maxInnings, 4);
});

test("unsupported match formats are rejected", () => {
  assert.throws(
    () => getMatchRules("T10"),
    /Unsupported match format/
  );
});

test("all supported formats have rules", () => {
  assert.deepEqual(Object.keys(MATCH_RULES), ["T20", "ODI", "TEST"]);
});