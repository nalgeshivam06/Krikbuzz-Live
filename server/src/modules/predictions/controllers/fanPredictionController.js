const {
  submitFanPrediction,
  getUserFanPrediction,
} = require("../services/fanPredictionService");

async function submitPrediction(req, res, next) {
  try {
    const prediction = await submitFanPrediction({
      matchId: req.params.matchId,
      userId: req.user.userId,
      predictedResult: req.body.predictedResult,
    });

    return res.status(201).json({
      success: true,
      message: "Prediction submitted successfully",
      data: prediction,
    });
  } catch (error) {
    next(error);
  }
}

async function getMyPrediction(req, res, next) {
  try {
    const prediction = await getUserFanPrediction({
      matchId: req.params.matchId,
      userId: req.user.userId,
    });

    return res.status(200).json({
      success: true,
      data: prediction,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  submitPrediction,
  getMyPrediction,
};