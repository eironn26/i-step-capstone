/**
 * Global error handler middleware
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // PostgreSQL errors
  if (err.code) {
    switch (err.code) {
      case '23505': // unique violation
        statusCode = 409;
        message = extractUniqueViolationMessage(err.detail);
        break;
      case '23503': // foreign key violation
        statusCode = 400;
        message = 'Referenced resource not found';
        break;
      case '22P02': // invalid input syntax
        statusCode = 400;
        message = 'Invalid data format';
        break;
      case '42P01': // undefined table
      case '42703': // undefined column
      case '42704': // undefined object / enum value
        statusCode = 500;
        message = 'Database is out of date: run database/migrations/002_academic_features.sql, then restart the backend';
        console.error(`[DB schema mismatch ${err.code}] ${err.message}`);
        break;
      default:
        statusCode = 500;
        message = 'Database error';
        // always log the real cause server-side (never sent to the browser)
        console.error(`[DB error ${err.code}] ${err.message}${err.position ? ` (position ${err.position})` : ''}`);
    }
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  // Validation errors
  if (err.name === 'ValidationError') {
    statusCode = 422;
  }

  if (process.env.NODE_ENV === 'development') {
    console.error('Error:', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack, detail: err.detail })
  });
};

const extractUniqueViolationMessage = (detail) => {
  if (!detail) return 'Resource already exists';
  if (detail.includes('email')) return 'Email already registered';
  if (detail.includes('username')) return 'Username already taken';
  if (detail.includes('invite_code')) return 'Invite code conflict, please try again';
  return 'Resource already exists';
};

/**
 * 404 handler
 */
const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`
  });
};

/**
 * Async handler wrapper - eliminates try/catch boilerplate
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Create custom error
 */
const createError = (message, statusCode = 500) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

module.exports = { errorHandler, notFound, asyncHandler, createError };
