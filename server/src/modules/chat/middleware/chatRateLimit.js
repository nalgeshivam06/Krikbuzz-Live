const WINDOW_MS = 10 * 1000;
const MAX_MESSAGES = 5;

const userWindows = new Map();

function chatRateLimit(req, res, next) {
  const userId = String(req.user.userId);
  const now = Date.now();

  // Remove expired windows.
  for (const [id, window] of userWindows) {
    if (now - window.startedAt >= WINDOW_MS) {
      userWindows.delete(id);
    }
  }

  let userWindow = userWindows.get(userId);
  console.log(
  `[CHAT RATE LIMIT] user=${userId} count=${userWindow?.count ?? 0}`
);

  if (!userWindow) {
    userWindow = {
      startedAt: now,
      count: 0,
    };

    userWindows.set(userId, userWindow);
  }

  if (userWindow.count >= MAX_MESSAGES) {
    const retryAfter = Math.ceil(
      (userWindow.startedAt + WINDOW_MS - now) / 1000
    );

    res.set("Retry-After", String(retryAfter));

    return res.status(429).json({
      success: false,
      message: "Too many messages. Please try again shortly.",
    });
  }

  userWindow.count += 1;
  console.log(`[CHAT RATE LIMIT] updated count=${userWindow.count}`);
  next();
}

module.exports = chatRateLimit;