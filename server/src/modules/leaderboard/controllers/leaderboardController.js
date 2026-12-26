const User = require("../../auth/models/User");

async function getLeaderboard(req, res, next) {
  try {
    const users = await User.find({})
      .select("username totalPoints")
      .sort({ totalPoints: -1, createdAt: 1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      data: users.map((user, index) => ({
        rank: index + 1,
        userId: user._id,
        username: user.username,
        points: user.totalPoints,
      })),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getLeaderboard,
};