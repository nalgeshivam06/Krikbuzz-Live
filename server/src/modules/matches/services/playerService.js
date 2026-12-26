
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

  if (completedRuns % 2 !== 0) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  if (
    wicket &&
    wicketKind === "runOut" &&
    ball.wicket.battersCrossed === true
  ) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  if (
    isLegalDelivery &&
    legalBallsAfterDelivery > 0 &&
    legalBallsAfterDelivery % 6 === 0
  ) {
    [striker, nonStriker] = [nonStriker, striker];
  }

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

function getBowlerLegalBalls(bowlingFigures, player) {
  return bowlingFigures
    .filter((figure) => figure.player === player)
    .reduce((total, figure) => total + figure.legalBalls, 0);
}

function rotateBowler(currentPlayers, format = "T20") {
  const bowlingOrder = currentPlayers.bowlingOrder ?? [];
  const bowlingFigures = currentPlayers.bowlingFigures ?? [];

  const previousBowler = currentPlayers.bowler;
  const nextBowlerIndex = currentPlayers.nextBowlerIndex ?? 0;

  const { getMatchRules } = require("../config/matchRules");
  const rules = getMatchRules(format);

  if (bowlingOrder.length < 2) {
    throw new Error("At least two bowlers are required");
  }

  for (let i = 0; i < bowlingOrder.length; i++) {
    const index = (nextBowlerIndex + i) % bowlingOrder.length;
    const candidate = bowlingOrder[index];

    const legalBallsBowled = getBowlerLegalBalls(
      bowlingFigures,
      candidate
    );

    const hasQuota =
      rules.maxOversPerBowler === null ||
      legalBallsBowled < rules.maxOversPerBowler * 6;

    if (candidate !== previousBowler && hasQuota) {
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
  const figuresByPlayer = new Map();

  for (const figure of currentPlayers.bowlingFigures ?? []) {
    const existing = figuresByPlayer.get(figure.player);

    if (existing) {
      existing.legalBalls += figure.legalBalls;
    } else {
      figuresByPlayer.set(figure.player, {
        player: figure.player,
        legalBalls: figure.legalBalls,
      });
    }
  }

  const bowler = ball.bowler;

  if (!figuresByPlayer.has(bowler)) {
    figuresByPlayer.set(bowler, {
      player: bowler,
      legalBalls: 0,
    });
  }

  const figure = figuresByPlayer.get(bowler);

  if (isLegalDelivery) {
    figure.legalBalls += 1;
  }

  return Array.from(figuresByPlayer.values());
}

module.exports = {
  updatePlayerPositions,
  rotateBowler,
  updateBowlingFigures,
};
