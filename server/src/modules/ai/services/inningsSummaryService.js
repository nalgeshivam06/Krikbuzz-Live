const Match = require("../../matches/models/Match");
const Ball = require("../../matches/models/Ball");
const { generateInningsSummary } = require("./geminiService");
const { broadcastInningsSummary } = require("../../matches/websocket/wsManager");

function buildInningsFacts(balls) {
  const batters = new Map();
  const bowlers = new Map();
  let totalRuns = 0;
  let wickets = 0;
  let boundaries = 0;

  for (const ball of balls) {
    const total = Number(ball.runs?.total ?? 0);
    const batterRuns = Number(ball.runs?.batter ?? 0);
    totalRuns += total;
    if (ball.wicket?.isWicket) wickets += 1;
    if (batterRuns === 4 || batterRuns === 6) boundaries += 1;

    const batter = batters.get(ball.batter) || { name: ball.batter, runs: 0, balls: 0, fours: 0, sixes: 0 };
    batter.runs += batterRuns;
    if (ball.isLegalDelivery) batter.balls += 1;
    if (batterRuns === 4) batter.fours += 1;
    if (batterRuns === 6) batter.sixes += 1;
    batters.set(ball.batter, batter);

    const bowler = bowlers.get(ball.bowler) || { name: ball.bowler, runsConceded: 0, wickets: 0, legalBalls: 0 };
    bowler.runsConceded += total - Number(ball.extras?.bye || 0) - Number(ball.extras?.legBye || 0) - Number(ball.extras?.penalty || 0);
    if (ball.wicket?.isWicket && !["runOut", "obstructingField"].includes(ball.wicket.kind)) bowler.wickets += 1;
    if (ball.isLegalDelivery) bowler.legalBalls += 1;
    bowlers.set(ball.bowler, bowler);
  }

  const topBatters = [...batters.values()].sort((a, b) => b.runs - a.runs).slice(0, 3);
  const topBowlers = [...bowlers.values()].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded).slice(0, 3);
  const keyMoments = balls
    .filter((ball) => ball.wicket?.isWicket || [4, 6].includes(Number(ball.runs?.batter)))
    .slice(-5)
    .map((ball) => ({
      over: ball.over,
      ball: ball.ballInOver,
      batter: ball.batter,
      bowler: ball.bowler,
      runs: ball.runs?.total ?? 0,
      wicket: Boolean(ball.wicket?.isWicket),
      dismissal: ball.wicket?.kind || null,
    }));

  return {
    totalRuns,
    wickets,
    legalBalls: balls.filter((ball) => ball.isLegalDelivery).length,
    boundaries,
    topBatters,
    topBowlers,
    keyMoments,
  };
}

async function createAndSaveInningsSummary(matchId, innings, cycleId) {
  const existing = await Match.findOne({
    matchId,
    inningsSummaries: { $elemMatch: { innings, cycleId } },
  }).lean();
  if (existing) {
    return existing.inningsSummaries.find((item) => item.innings === innings && item.cycleId === cycleId);
  }

  const balls = await Ball.find({ matchId, innings, cycleId }).sort({ seq: 1 }).lean();
  if (!balls.length) return null;

  const match = await Match.findOne({ matchId }).lean();
  if (!match) return null;

  const facts = buildInningsFacts(balls);
  const battingTeamKey = innings % 2 === 1 ? "home" : "away";
  const summaryInput = {
    matchTitle: match.title,
    innings,
    battingTeam: match.teams?.[battingTeamKey]?.name || "Unknown team",
    score: `${facts.totalRuns}/${facts.wickets}`,
    overs: `${Math.floor(facts.legalBalls / 6)}.${facts.legalBalls % 6}`,
    ...facts,
  };
  const generated = await generateInningsSummary(summaryInput);
  const summary = {
    innings,
    cycleId,
    battingTeam: summaryInput.battingTeam,
    score: summaryInput.score,
    overs: summaryInput.overs,
    highlights: generated.highlights,
    narrative: generated.narrative,
    generatedBy: generated.generatedBy,
    generatedAt: new Date(),
  };

  const writeResult = await Match.updateOne(
    { matchId, cycleId, inningsSummaries: { $not: { $elemMatch: { innings, cycleId } } } },
    { $push: { inningsSummaries: summary } },
  );

  const latest = await Match.findOne({ matchId }).lean();
  const saved = latest?.inningsSummaries?.find((item) => item.innings === innings && item.cycleId === cycleId) || summary;
  if (writeResult.modifiedCount > 0) broadcastInningsSummary(matchId, saved);
  return saved;
}

module.exports = { buildInningsFacts, createAndSaveInningsSummary };
