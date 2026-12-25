
function getBattingTeamKey(innings) {
  return innings % 2 === 1 ? "home" : "away";
}

function createInningsPlayers(lineups, innings) {
  const battingTeam = getBattingTeamKey(innings);
  const bowlingTeam = battingTeam === "home" ? "away" : "home";

  const battingOrder = lineups?.[battingTeam]?.battingOrder ?? [];
  const bowlingOrder = lineups?.[bowlingTeam]?.bowlingOrder ?? [];

  if (battingOrder.length < 2) {
    throw new Error(`Invalid batting lineup for innings ${innings}`);
  }

  if (bowlingOrder.length < 2) {
    throw new Error(`Invalid bowling lineup for innings ${innings}`);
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
