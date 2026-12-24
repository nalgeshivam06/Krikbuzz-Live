
function calculateBallScore(ball) {
  const batterRuns = ball.runs?.batter ?? 0;
  const extraRuns = ball.extras?.runs ?? 0;
  const extraType = ball.extras?.type ?? "none";

  const totalRuns = batterRuns + extraRuns;

  // Wides and no-balls are not legal deliveries.
  const isLegalDelivery = !["wide", "noBall"].includes(extraType);

  return {
    totalRuns,
    batterRuns,
    extraRuns,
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
  return (
    score.wickets >= 10 ||
    score.legalBalls >= maxOvers * 6 ||
    (target !== null && score.runs >= target)
  );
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
  calculateBallScore,
  calculateRunRate,
  calculateOvers,
  updateScore,
  isInningsComplete,
};
