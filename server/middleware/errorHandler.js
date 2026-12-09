/**
 * Handles unknown API routes with a standardized 404 JSON response.
 */
function apiNotFoundHandler(req, res) {
  res.status(404).json({
    error: 'NotFound',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized Express error handler.
 */
function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error('[LUXORA Server Error]', err);
  }

  res.status(statusCode).json({
    error: err.name || 'ServerError',
    message:
      statusCode === 500 && process.env.NODE_ENV === 'production'
        ? 'An unexpected server error occurred.'
        : err.message || 'Request failed.',
  });
}

module.exports = {
  apiNotFoundHandler,
  errorHandler,
};
