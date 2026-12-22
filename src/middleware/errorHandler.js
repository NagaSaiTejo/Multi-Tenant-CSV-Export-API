/**
 * Global Error Handling Middleware
 * Ensures all internal server errors return sanitized 500 responses without leaking stack traces or database errors.
 */
function errorHandler(err, req, res, next) {
  // Handle JSON parsing errors from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  // Handle client-induced bad requests
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ error: err.message || 'Bad Request' });
  }

  // Sanitized generic 500 response (never leak stack trace or internal details)
  return res.status(500).json({ error: 'Internal server error' });
}

/**
 * 404 Not Found Handler for undefined routes
 */
function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

module.exports = {
  errorHandler,
  notFoundHandler
};
