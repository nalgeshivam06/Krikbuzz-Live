const MATCH_RULES = {
  T20: {
    maxOvers: 20,
    maxOversPerBowler: 4,
    maxInnings: 2,
  },

  ODI: {
    maxOvers: 50,
    maxOversPerBowler: 10,
    maxInnings: 2,
  },

  TEST: {
    maxOvers: null,
    maxOversPerBowler: null,
    maxInnings: 4,
  },
};

function getMatchRules(format) {
  const rules = MATCH_RULES[format];

  if (!rules) {
    throw new Error(`Unsupported match format: ${format}`);
  }

  return rules;
}

module.exports = {
  MATCH_RULES,
  getMatchRules,
};