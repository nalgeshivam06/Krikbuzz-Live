
function updatePlayerPositions(
  currentPlayers,
  ball,
  isLegalDelivery,
  legalBallsAfterDelivery
) {
  let striker = currentPlayers.striker;
  let nonStriker = currentPlayers.nonStriker;

  let nextBatterIndex = currentPlayers.nextBatterIndex ?? 2;
  const battingOrder = currentPlayers.battingOrder ?? [];

  const completedRuns = ball.runs?.completed ?? 0;
  const wicket = ball.wicket?.isWicket ?? false;
  const wicketKind = ball.wicket?.kind;
  const playerOut = ball.wicket?.playerOut;

  // Each completed run changes the ends of the two batters.
  if (completedRuns % 2 !== 0) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  // On a run-out, account for crossing during the unfinished run.
  if (
    wicket &&
    wicketKind === "runOut" &&
    ball.wicket.battersCrossed === true
  ) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  // At the end of an over, the batters change ends.
  if (
    isLegalDelivery &&
    legalBallsAfterDelivery > 0 &&
    legalBallsAfterDelivery % 6 === 0
  ) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  // Replace the dismissed batter at their current end.
  if (wicket) {
    if (!playerOut) {
      throw new Error("Dismissed player is required");
    }

    const nextBatter = battingOrder[nextBatterIndex] ?? null;

    if (striker === playerOut) {
      striker = nextBatter;
    } else if (nonStriker === playerOut) {
      nonStriker = nextBatter;
    } else {
      throw new Error("Dismissed player is not currently batting");
    }

    if (nextBatter) {
      nextBatterIndex++;
    }
  }

  return {
    ...currentPlayers,
    striker,
    nonStriker,
    nextBatterIndex,
  };
}

function rotateBowler(currentPlayers) {
  const bowlingOrder = currentPlayers.bowlingOrder ?? [];
  const bowlingFigures = currentPlayers.bowlingFigures ?? [];

  const previousBowler = currentPlayers.bowler;
  const nextBowlerIndex = currentPlayers.nextBowlerIndex ?? 0;

  if (bowlingOrder.length < 2) {
    throw new Error("At least two bowlers are required");
  }

  for (let i = 0; i < bowlingOrder.length; i++) {
    const index = (nextBowlerIndex + i) % bowlingOrder.length;
    const candidate = bowlingOrder[index];

    const figure = bowlingFigures.find(
      (item) => item.player === candidate
    );

    const legalBallsBowled = figure?.legalBalls ?? 0;

    // T20 limit: four overs per bowler.
    if (
      candidate !== previousBowler &&
      legalBallsBowled < 24
    ) {
      return {
        ...currentPlayers,
        bowler: candidate,
        nextBowlerIndex: (index + 1) % bowlingOrder.length,
      };
    }
  }

  throw new Error("No eligible bowler available");
}

function updateBowlingFigures(currentPlayers, ball, isLegalDelivery) {
  const bowlingFigures = (currentPlayers.bowlingFigures ?? []).map(
    (figure) => ({
      ...figure,
    })
  );

  const bowler = ball.bowler;

  let figure = bowlingFigures.find(
    (item) => item.player === bowler
  );

  if (!figure) {
    figure = {
      player: bowler,
      legalBalls: 0,
    };

    bowlingFigures.push(figure);
  }

  if (isLegalDelivery) {
    figure.legalBalls += 1;
  }

  return bowlingFigures;
}

module.exports = {
  updatePlayerPositions,
  rotateBowler,
  updateBowlingFigures,
};
