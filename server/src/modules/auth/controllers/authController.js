const {
  registerUser,
  loginUser,
} = require("../services/authService");

async function register(req, res, next) {
  try {
    const result = await registerUser({
      ...req.body,
      username: req.body.username || req.body.name,
    });

    res.status(201).json({
      success: true,
      message: "Registration successful",
      ...result,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const result = await loginUser(req.body);

    res.status(200).json({
      success: true,
      message: "Login successful",
      ...result,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
};
