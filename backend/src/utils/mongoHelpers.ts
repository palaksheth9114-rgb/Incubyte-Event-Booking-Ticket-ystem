import mongoose from 'mongoose';
import { AppError } from './AppError';

const DUPLICATE_KEY_ERROR_CODE = 11000;

/**
 * Checks whether a Mongoose/MongoDB error is a unique-index duplicate key error (code 11000).
 */
export const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR_CODE;

/**
 * Ensures an ID string is a valid 24-character MongoDB ObjectId, otherwise throws a 404/400 AppError.
 */
export const assertValidObjectId = (
  id: string,
  notFoundMessage: string
): void => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(notFoundMessage, 404);
  }
};

/**
 * Escapes special regular-expression characters in user-supplied search strings.
 */
export const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
