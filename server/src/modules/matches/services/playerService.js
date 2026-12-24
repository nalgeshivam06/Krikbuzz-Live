
function updatePlayerPositions(
  currentPlayers,
  ball,
  isLegalDelivery,
  legalBallsAfterDelivery
) {
  let striker = currentPlayers.striker;
  let nonStriker = currentPlayers.nonStriker;

  let nextBatterIndex = currentPlayers.nextBatterIndex ?? 2;

  const batterRuns = ball.runs?.batter ?? 0;
  const extraRuns = ball.extras?.runs ?? 0;
  const totalRuns = batterRuns + extraRuns;

  // Rotate strike after an odd number of completed runs.
  if (totalRuns % 2 !== 0) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  // Rotate strike at the end of a completed over.
  if (
    isLegalDelivery &&
    legalBallsAfterDelivery > 0 &&
    legalBallsAfterDelivery % 6 === 0
  ) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  // Replace the dismissed batter.
  if (ball.wicket?.isWicket) {
    const playerOut = ball.wicket.playerOut || striker;
    const battingOrder = currentPlayers.battingOrder ?? [];

    const nextBatter = battingOrder[nextBatterIndex];

    if (playerOut === striker) {
      striker = nextBatter ?? null;
    } else if (playerOut === nonStriker) {
      nonStriker = nextBatter ?? null;
    }

    if (nextBatter) {
      nextBatterIndex++;
    }
  }

  return {
    striker,
    nonStriker,
    bowler: currentPlayers.bowler,
    battingOrder: currentPlayers.battingOrder,
    nextBatterIndex,
  };
}

module.exports = { updatePlayerPositions };
