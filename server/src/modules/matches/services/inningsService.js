
function getBattingTeamKey(innings) {
  return innings % 2 === 1 ? "home" : "away";
}

function createInningsPlayers(lineups, innings) {
  const battingTeam = getBattingTeamKey(innings);

  const battingOrder =
    lineups?.[battingTeam]?.battingOrder ?? [];

  // Bowling order is stored alongside the batting team's lineup.
  const bowlingOrder =
    lineups?.[battingTeam]?.bowlingOrder ?? [];

  if (battingOrder.length < 2) {
    throw new Error(
      `Invalid batting lineup for ${battingTeam}`
    );
  }

  if (bowlingOrder.length < 2) {
    throw new Error(
      `Invalid bowling lineup for ${battingTeam}`
    );
  }

  return {
    striker: battingOrder[0],
    nonStriker: battingOrder[1],
    bowler: bowlingOrder[0],
    battingOrder,
    nextBatterIndex: 2,
    bowlingOrder,
    bowlingFigures: [],
    nextBowlerIndex: 1,
  };
}

module.exports = {
  getBattingTeamKey,
  createInningsPlayers,
};
