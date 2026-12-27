
const OverPrediction = require("../../predictions/models/OverPrediction");
const User = require("../../auth/models/User");

async function getLeaderboard(req, res, next) {
  try {
    const matchId = req.params.id || req.params.matchId;

    if (!matchId) {
      return res.status(400).json({
        success: false,
        message: "Match ID is required",
      });
    }

    const leaderboard = await OverPrediction.aggregate([
      {
        $match: { matchId },
      },
      {
        $group: {
          _id: "$userId",
          points: { $sum: "$pointsAwarded" },
        },
      },
      {
        $sort: { points: -1, _id: 1 },
      },
      {
        $limit: 20,
      },
      {
        $lookup: {
          from: User.collection.name,
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      {
        $unwind: "$user",
      },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          username: "$user.username",
          points: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      data: leaderboard.map((user, index) => ({
        rank: index + 1,
        ...user,
      })),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getLeaderboard,
};
