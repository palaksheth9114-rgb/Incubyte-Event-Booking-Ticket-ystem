import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';

interface ErrorResponseBody {
  success: false;
  message: string;
  details?: unknown;
  stack?: string;
}

const isMalformedJsonError = (err: Error): boolean =>
  err instanceof SyntaxError && 'body' in err;

/**
 * Forwards unmatched routes as a 404 AppError to the centralized error handler.
 */
export const notFoundHandler = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  next(new AppError(`Route not found: ${req.originalUrl}`, 404));
};

/**
 * Centralized Express error-handling middleware producing consistent JSON responses.
 */
export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (isMalformedJsonError(err)) {
    statusCode = 400;
    message = 'Invalid JSON payload';
  } else {
    console.error('Unexpected error:', err);
  }

  const responseBody: ErrorResponseBody = {
    success: false,
    message,
    ...(details !== undefined ? { details } : {}),
    ...(process.env.NODE_ENV === 'development' && err.stack
      ? { stack: err.stack }
      : {}),
  };

  res.status(statusCode).json(responseBody);
};
