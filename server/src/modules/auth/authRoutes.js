const express = require("express");

const {
  register,
  login,
} = require("./controllers/authController");

const authenticate = require("./middleware/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/signup", register);
router.post("/login", login);

router.get("/me", authenticate, (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      id: req.user.userId,
      username: req.user.username,
      role: req.user.role,
    },
  });
});

module.exports = router;