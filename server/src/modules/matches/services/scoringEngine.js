
function normalizeExtras(extras = {}) {
  extras = extras ?? {};

  const legacyType = extras.type ?? "none";
  const legacyRuns = extras.runs ?? 0;

  const normalized = {
    wide: extras.wide ?? 0,
    noBall: extras.noBall ?? 0,
    bye: extras.bye ?? 0,
    legBye: extras.legBye ?? 0,
    penalty: extras.penalty ?? 0,
  };

  const hasNewExtras = Object.values(normalized).some(
    (runs) => runs > 0
  );

  // Support historical records using { type, runs }.
  if (!hasNewExtras && legacyRuns > 0) {
    if (legacyType === "wide") normalized.wide = legacyRuns;
    else if (legacyType === "noBall") normalized.noBall = legacyRuns;
    else if (legacyType === "bye") normalized.bye = legacyRuns;
    else if (legacyType === "legBye") normalized.legBye = legacyRuns;
    else if (legacyType === "penalty") normalized.penalty = legacyRuns;
  }

  return normalized;
}

function validateDelivery(ball) {
  if (!ball || typeof ball !== "object") {
    throw new Error("Invalid delivery data");
  }

  const batterRuns = ball.runs?.batter ?? 0;
  const extras = normalizeExtras(ball.extras);

  const allRuns = [batterRuns, ...Object.values(extras)];

  if (allRuns.some(
    (runs) => !Number.isInteger(runs) || runs < 0
  )) {
    throw new Error("Runs must be non-negative integers");
  }

  // A no-ball carries exactly one mandatory penalty run.
  if (extras.noBall !== 0 && extras.noBall !== 1) {
    throw new Error("No-ball penalty must be exactly one run");
  }

  if (extras.wide > 0 && extras.noBall > 0) {
    throw new Error("A delivery cannot be both wide and no-ball");
  }

  if (extras.wide > 0 && batterRuns > 0) {
    throw new Error("A wide cannot include batter runs");
  }

  if ((extras.bye > 0 || extras.legBye > 0) && batterRuns > 0) {
    throw new Error("A bye or leg-bye cannot include batter runs");
  }

  if (extras.wide > 0 && (extras.bye > 0 || extras.legBye > 0)) {
    throw new Error("A wide cannot include byes or leg-byes");
  }

  if (extras.bye > 0 && extras.legBye > 0) {
    throw new Error("A delivery cannot include both byes and leg-byes");
  }

  const completedRuns = ball.runs?.completed ?? 0;

  if (!Number.isInteger(completedRuns) || completedRuns < 0) {
    throw new Error("Completed runs must be a non-negative integer");
  }

  // MVP convention: four and six are treated as boundaries,
  // not completed running. The simulator follows this convention.
  if (
    (batterRuns === 4 || batterRuns === 6) &&
    completedRuns !== 0
  ) {
    throw new Error("Boundary deliveries cannot include completed running");
  }

  const maximumCompletedRuns =
    batterRuns +
    extras.bye +
    extras.legBye +
    Math.max(0, extras.wide - 1);

  if (completedRuns > maximumCompletedRuns) {
    throw new Error("Completed runs cannot exceed physical runs scored");
  }

  return {
    batterRuns,
    extras,
    completedRuns,
  };
}

function validateDismissal(ball, extras) {
  const wicket = ball.wicket;

  if (!wicket?.isWicket) return true;

  const validDismissals = [
    "bowled",
    "caught",
    "lbw",
    "runOut",
    "stumped",
    "hitWicket",
    "hitBallTwice",
    "obstructingField",
  ];

  if (!validDismissals.includes(wicket.kind)) {
    throw new Error("Invalid dismissal type");
  }

  if (extras.noBall > 0) {
    const allowedOnNoBall = [
      "runOut",
      "hitBallTwice",
      "obstructingField",
    ];

    if (!allowedOnNoBall.includes(wicket.kind)) {
      throw new Error(`${wicket.kind} is not allowed on a no-ball`);
    }
  }

  if (extras.wide > 0) {
    const allowedOnWide = [
      "runOut",
      "stumped",
      "hitWicket",
      "obstructingField",
    ];

    if (!allowedOnWide.includes(wicket.kind)) {
      throw new Error(`${wicket.kind} is not allowed on a wide`);
    }
  }

  return true;
}

function calculateBallScore(ball) {
  const {
    batterRuns,
    extras,
    completedRuns,
  } = validateDelivery(ball);

  validateDismissal(ball, extras);

  const extraRuns = Object.values(extras).reduce(
    (total, runs) => total + runs,
    0
  );

  const totalRuns = batterRuns + extraRuns;

  const isLegalDelivery =
    extras.wide === 0 && extras.noBall === 0;

  return {
    batterRuns,
    extraRuns,
    totalRuns,
    completedRuns,
    normalizedExtras: extras,
    isLegalDelivery,
    isWicket: ball.wicket?.isWicket ?? false,
  };
}

function calculateRunRate(runs, legalBalls) {
  if (legalBalls === 0) return 0;

  return Number(((runs / legalBalls) * 6).toFixed(2));
}

function calculateOvers(legalBalls) {
  const completedOvers = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;

  return `${completedOvers}.${remainingBalls}`;
}

function isInningsComplete(score, maxOvers = 20, target = null) {
  const allOut = score.wickets >= 10;

  const oversCompleted =
    maxOvers !== null && score.legalBalls >= maxOvers * 6;

  const targetReached =
    target !== null && score.runs >= target;

  return allOut || oversCompleted || targetReached;
}

function updateScore(currentScore, ball) {
  const result = calculateBallScore(ball);

  const runs = currentScore.runs + result.totalRuns;
  const wickets = currentScore.wickets + (result.isWicket ? 1 : 0);
  const legalBalls =
    currentScore.legalBalls + (result.isLegalDelivery ? 1 : 0);

  return {
    runs,
    wickets,
    legalBalls,
    overs: calculateOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
  };
}

module.exports = {
  normalizeExtras,
  validateDelivery,
  calculateBallScore,
  calculateRunRate,
  calculateOvers,
  updateScore,
  isInningsComplete,
  validateDismissal,
};
