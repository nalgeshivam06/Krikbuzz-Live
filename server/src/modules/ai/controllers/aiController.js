const { getMatchContext } = require("../services/matchContextService");

const { askGemini } = require("../services/geminiService");

async function askMatch(req, res, next) {
  try {
    const { matchId } = req.params;
    const { question } = req.body;

    if (
      typeof question !== "string" ||
      question.trim().length < 3 ||
      question.trim().length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Question must be between 3 and 500 characters",
      });
    }

    const matchContext = await getMatchContext(matchId);

    const answer = await askGemini(question.trim(), matchContext);

    return res.status(200).json({
      success: true,
      matchId,
      question: question.trim(),
      answer,
      data: {
        matchId,
        question: question.trim(),
        answer,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { askMatch };
