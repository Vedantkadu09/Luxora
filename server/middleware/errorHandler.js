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
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Uploaded file exceeds the maximum allowed size limit.',
    });
  }

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Malformed JSON request body.',
    });
  }

  if (err && err.code === '22P02') {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Invalid identifier format.',
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error('[LUXORA Server Error]', err);
  }

  return res.status(statusCode).json({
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
