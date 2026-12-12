const DEFAULT_ERROR_STATUS = 500;
const MIN_ERROR_STATUS = 400;
const MAX_ERROR_STATUS = 599;

const normalizeStatusCode = (statusCode: number): number => {
  if (
    !Number.isInteger(statusCode) ||
    statusCode < MIN_ERROR_STATUS ||
    statusCode > MAX_ERROR_STATUS
  ) {
    return DEFAULT_ERROR_STATUS;
  }
  return statusCode;
};

/**
 * Represents a known operational HTTP error that can be safely returned to clients.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number = DEFAULT_ERROR_STATUS,
    details?: unknown
  ) {
    super(message);
    this.statusCode = normalizeStatusCode(statusCode);
    this.isOperational = true;
    this.details = details;

    Object.setPrototypeOf(this, AppError.prototype);
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}
