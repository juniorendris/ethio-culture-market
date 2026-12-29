class AppError extends Error {
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
  }
}

function notFoundHandler(_req, res) {
  res.status(404).json({
    success: false,
    message: 'Route not found.',
  });
}

function createErrorHandler(logger) {
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, _next) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413)) {
      return res.status(413).json({
        success: false,
        message: 'Request payload is too large.',
      });
    }

    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({
        success: false,
        message: 'Malformed JSON request body.',
      });
    }

    const statusCode = err && err.isOperational && err.statusCode ? err.statusCode : 500;
    const message =
      statusCode >= 500 ? 'An unexpected error occurred.' : err.message || 'Request failed.';

    if (statusCode >= 500 && logger) {
      logger.error('Unhandled request error', {
        method: req.method,
        path: req.originalUrl,
        statusCode,
        errorName: err?.name,
        errorMessage: err?.message,
      });
    }

    const body = {
      success: false,
      message,
    };

    if (err && Array.isArray(err.errors) && err.errors.length > 0) {
      body.errors = err.errors;
    }

    return res.status(statusCode).json(body);
  };
}

module.exports = {
  AppError,
  notFoundHandler,
  createErrorHandler,
};
