const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

function generateToken(user) {
  return jwt.sign(
    {
      userId: user._id,
      username: user.username,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
}

async function registerUser({ username, email, password }) {
  const cleanUsername = typeof username === "string" ? username.trim() : "";

  const cleanEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";

  if (cleanUsername.length < 3 || cleanUsername.length > 24) {
    const error = new Error("Username must be between 3 and 24 characters");
    error.statusCode = 400;
    throw error;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    const error = new Error("Please provide a valid email address");
    error.statusCode = 400;
    throw error;
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 72
  ) {
    const error = new Error("Password must be between 8 and 72 characters");
    error.statusCode = 400;
    throw error;
  }

  const existingUser = await User.findOne({
    $or: [{ email: cleanEmail }, { username: cleanUsername }],
  });

  if (existingUser) {
    const error = new Error("Username or email is already registered");
    error.statusCode = 409;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await User.create({
    username: cleanUsername,
    email: cleanEmail,
    password: hashedPassword,
  });

  return {
    user: {
      id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
    },
    token: generateToken(user),
  };
}

async function loginUser({ email, password }) {
  const cleanEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!cleanEmail || typeof password !== "string") {
    const error = new Error("Email and password are required");
    error.statusCode = 400;
    throw error;
  }

  const user = await User.findOne({ email: cleanEmail }).select("+password");

  if (!user || !(await bcrypt.compare(password, user.password))) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  return {
    user: {
      id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
    },
    token: generateToken(user),
  };
}

module.exports = {
  registerUser,
  loginUser,
};
