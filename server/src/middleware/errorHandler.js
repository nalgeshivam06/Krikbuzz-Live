
function errorHandler(err, req, res, next) {
  console.error("API Error:", {
    method: req.method,
    path: req.originalUrl,
    message: err.message,
  });

  const statusCode = err.statusCode || 500;

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode === 500
        ? "Internal server error"
        : err.message,
  });
}

module.exports = errorHandler;
