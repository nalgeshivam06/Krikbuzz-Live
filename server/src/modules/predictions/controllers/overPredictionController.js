const {
  submitOverPrediction,
} = require("../services/overPredictionService");

async function submitOverPredictionController(req, res, next) {
  try {
    const prediction = await submitOverPrediction({
      matchId: req.params.id,
      userId: req.user.userId,
      innings: req.body.innings,
      over: req.body.over,
      bucket: req.body.bucket,
    });

    res.status(201).json({
      success: true,
      message: "Over prediction submitted",
      data: prediction,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { submitOverPredictionController };