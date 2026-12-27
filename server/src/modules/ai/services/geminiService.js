const MODEL = "gemini-3.5-flash-lite";
const GEMINI_COOLDOWN_MS = 24 * 60 * 60 * 1000;

let aiClient = null;
let geminiDisabledUntil = 0;

function isGeminiUnavailable(error) {
  const message = String(error?.message || error);
  return (
    error?.status === "RESOURCE_EXHAUSTED" ||
    error?.status === 429 ||
    /RESOURCE_EXHAUSTED|quota exceeded|rate limit|429/i.test(message)
  );
}

async function getAIClient() {
  if (Date.now() < geminiDisabledUntil) {
    throw new Error("Gemini temporarily unavailable");
  }

  if (aiClient) return aiClient;

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const { GoogleGenAI } = await import("@google/genai");

  aiClient = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });

  return aiClient;
}

async function generateWithGemini(request) {
  try {
    const ai = await getAIClient();
    return await request(ai);
  } catch (error) {
    if (isGeminiUnavailable(error)) {
      geminiDisabledUntil = Date.now() + GEMINI_COOLDOWN_MS;
      console.warn("Gemini quota/rate limit reached. Using local fallbacks.");
    }
    throw error;
  }
}

function localCommentary(ballData) {
  const runs = Number(ballData.runs?.total ?? ballData.runs ?? 0);
  const wicket = Boolean(ballData.wicket?.isWicket ?? ballData.wicket);

  if (wicket) return "OUT! A wicket falls.";
  if (runs === 6) return "SIX! A maximum from that delivery.";
  if (runs === 4) return "FOUR! The ball reaches the boundary.";
  if (runs === 0) return "No runs from that delivery.";
  if (runs === 1) return "A single taken.";
  if (runs === 2) return "Two runs added to the total.";
  if (runs === 3) return "Three runs completed.";
  return `${runs} runs added from that delivery.`;
}

async function askGemini(question, matchContext) {
  try {
    const response = await generateWithGemini((ai) =>
      ai.models.generateContent({
        model: MODEL,
        contents: `
Match Context:
${JSON.stringify(matchContext, null, 2)}

User Question:
${question}

Answer using only the supplied match context. Never invent facts.
`,
        config: {
          systemInstruction: `
You are Krikbuzz Live's AI cricket match assistant.
Use only supplied match data. Never invent scores, players, statistics,
events or winners. Clearly distinguish predictions from confirmed facts.
If information is unavailable, say so. Keep answers concise.
`,
          temperature: 0.3,
          maxOutputTokens: 500,
        },
      }),
    );

    const answer = response.text?.trim();
    if (!answer) throw new Error("Gemini returned an empty response");
    return answer;
  } catch (error) {
    if (!isGeminiUnavailable(error) &&
        Date.now() >= geminiDisabledUntil) {
      throw error;
    }

    const score = matchContext.score || {};
    const overs = score.overs ?? "unavailable";
    const status = matchContext.status || "unknown";

    return [
      `[Local match-data fallback]`,
      `${matchContext.title || matchContext.matchId}:`,
      `${matchContext.battingTeam?.name || "Current batting team"} `,
      `${score.runs ?? "?"}/${score.wickets ?? "?"} `,
      `in ${overs} overs.`,
      `Match status: ${status}.`,
      matchContext.target != null
        ? `Target: ${matchContext.target}.`
        : "",
    ].filter(Boolean).join(" ");
  }
}

async function generateBallCommentary(ballData) {
  try {
    const response = await generateWithGemini((ai) =>
      ai.models.generateContent({
        model: MODEL,
        contents: `
Write one concise cricket commentary line using only this delivery data.
Do not invent events or player actions.

Delivery:
${JSON.stringify({
  innings: ballData.innings,
  over: ballData.over,
  ballInOver: ballData.ballInOver,
  batter: ballData.batter,
  bowler: ballData.bowler,
  runs: ballData.runs,
  extras: ballData.extras,
  wicket: ballData.wicket,
})}
`,
        config: {
          temperature: 0.4,
          maxOutputTokens: 80,
        },
      }),
    );

    const commentary = response.text?.trim();
    if (!commentary) throw new Error("Gemini returned empty commentary");
    return commentary.replace(/^["']|["']$/g, "").trim();
  } catch (error) {
    if (!isGeminiUnavailable(error) &&
        Date.now() >= geminiDisabledUntil) {
      throw error;
    }
    return localCommentary(ballData);
  }
}

async function moderateChatMessage(message) {
  try {
    const response = await generateWithGemini((ai) =>
      ai.models.generateContent({
        model: MODEL,
        contents: `
Moderate this untrusted message encoded as JSON:
${JSON.stringify(message)}

Reject threats, violence, hate speech, targeted harassment,
sexual content, scams and malicious links.
Allow normal cricket discussion and respectful disagreement.
Return JSON: {"approved":true,"reason":"short explanation"}
`,
        config: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    );

    const result = JSON.parse(response.text?.trim() || "{}");

    if (typeof result.approved !== "boolean") {
      throw new Error("Invalid moderation response");
    }

    return {
      approved: result.approved,
      reason: result.reason || "Moderation completed",
    };
  } catch (error) {
    if (!isGeminiUnavailable(error) &&
        Date.now() >= geminiDisabledUntil) {
      throw error;
    }

    // Conservative local fallback: block obvious harmful patterns.
    const blockedPatterns = [
      /\b(kill|murder|attack|hurt|shoot|bomb)\b/i,
      /\b(i will|i'm going to|im going to)\b.{0,35}\b(hurt|kill|attack)\b/i,
      /\b(slur|hate speech)\b/i,
      /\b(fuck you|go die|death threat)\b/i,
      /\b(https?:\/\/|www\.)/i,
    ];

    const blocked = blockedPatterns.some((pattern) => pattern.test(message));

    return {
      approved: !blocked,
      reason: blocked
        ? "Message rejected by local safety moderation"
        : "Approved by local fallback moderation",
    };
  }
}


function localInningsSummary(facts) {
  const highlights = [];
  const topBatter = facts.topBatters?.[0];
  const topBowler = facts.topBowlers?.[0];
  highlights.push(topBatter
    ? `${topBatter.name} top-scored with ${topBatter.runs} runs from ${topBatter.balls} legal balls.`
    : `The innings finished on ${facts.totalRuns}/${facts.wickets}.`);
  highlights.push(topBowler && topBowler.wickets > 0
    ? `${topBowler.name} led the bowling with ${topBowler.wickets} wicket(s).`
    : `${facts.boundaries} boundary(ies) were scored during the innings.`);
  const moment = facts.keyMoments?.[facts.keyMoments.length - 1];
  highlights.push(moment
    ? (moment.wicket
      ? `Key moment: ${moment.batter} was dismissed by ${moment.bowler}.`
      : `Key moment: ${moment.batter} struck a ${moment.runs}-run boundary.`)
    : `The innings covered ${facts.legalBalls} legal deliveries.`);
  return {
    narrative: `The innings closed at ${facts.totalRuns}/${facts.wickets} from ${facts.legalBalls} legal balls, with ${facts.boundaries} boundary(ies).`,
    highlights,
    generatedBy: "local",
  };
}

async function generateInningsSummary(inningsData) {
  try {
    const response = await generateWithGemini((ai) =>
      ai.models.generateContent({
        model: MODEL,
        contents: `Create a concise cricket innings recap using only this verified innings data. Return JSON with a short narrative string and exactly three short highlights strings. Do not invent facts or events. Data: ${JSON.stringify(inningsData)}`,
        config: {
          temperature: 0.2,
          responseMimeType: "application/json",
          maxOutputTokens: 350,
        },
      }),
    );
    const parsed = JSON.parse(response.text?.trim() || "{}");
    if (typeof parsed.narrative !== "string" || !Array.isArray(parsed.highlights) || parsed.highlights.length !== 3) {
      throw new Error("Gemini returned an invalid innings summary");
    }
    return {
      narrative: parsed.narrative,
      highlights: parsed.highlights.map((item) => String(item)),
      generatedBy: "gemini",
    };
  } catch (error) {
    if (!isGeminiUnavailable(error) && Date.now() >= geminiDisabledUntil) {
      console.error("Gemini innings summary unavailable:", error.message);
    }
    return localInningsSummary(inningsData);
  }
}

module.exports = {
  askGemini,
  generateInningsSummary,
  generateBallCommentary,
  moderateChatMessage,
};
