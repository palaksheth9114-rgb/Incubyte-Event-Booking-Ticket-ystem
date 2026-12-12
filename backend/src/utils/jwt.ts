import jwt, { SignOptions } from 'jsonwebtoken';
import { UserRole } from '../models/User';
import { AppError } from './AppError';

export interface GenerateTokenInput {
  userId: string;
  role: UserRole;
}

export interface AuthTokenPayload extends GenerateTokenInput {
  iat?: number;
  exp?: number;
}

export interface TokenOptions {
  secret?: string;
  expiresIn?: string;
}

const DEFAULT_EXPIRES_IN = '1d';
const UNAUTHORIZED_STATUS = 401;
const INVALID_TOKEN_MESSAGE = 'Invalid or expired authentication token';
const VALID_ROLES = new Set<string>(Object.values(UserRole));

const createInvalidTokenError = (): AppError =>
  new AppError(INVALID_TOKEN_MESSAGE, UNAUTHORIZED_STATUS);

const resolveJwtSecret = (secretOverride?: string): string => {
  const secret = (secretOverride ?? process.env.JWT_SECRET ?? '').trim();
  if (!secret) {
    throw new Error('Missing JWT_SECRET configuration.');
  }
  return secret;
};

const resolveExpiresIn = (
  expiresInOverride?: string
): SignOptions['expiresIn'] => {
  const value =
    (expiresInOverride ?? process.env.JWT_EXPIRES_IN ?? '').trim() ||
    DEFAULT_EXPIRES_IN;
  return value as SignOptions['expiresIn'];
};

const isAuthTokenPayload = (decoded: unknown): decoded is AuthTokenPayload => {
  if (!decoded || typeof decoded !== 'object') {
    return false;
  }

  const record = decoded as Record<string, unknown>;
  return (
    typeof record.userId === 'string' &&
    record.userId.trim().length > 0 &&
    typeof record.role === 'string' &&
    VALID_ROLES.has(record.role)
  );
};

/**
 * Generates a signed JWT access token for an authenticated user.
 */
export const generateToken = (
  payload: GenerateTokenInput,
  options: TokenOptions = {}
): string => {
  const userId = payload.userId?.trim();
  if (!userId) {
    throw new Error('Cannot generate token without a valid userId.');
  }

  const secret = resolveJwtSecret(options.secret);
  const expiresIn = resolveExpiresIn(options.expiresIn);

  return jwt.sign({ userId, role: payload.role }, secret, { expiresIn });
};

/**
 * Verifies a JWT access token and returns its typed payload.
 */
export const verifyToken = (
  token: string,
  secretOverride?: string
): AuthTokenPayload => {
  const trimmedToken = token?.trim();
  if (!trimmedToken) {
    throw createInvalidTokenError();
  }

  const secret = resolveJwtSecret(secretOverride);

  let decoded: unknown;
  try {
    decoded = jwt.verify(trimmedToken, secret);
  } catch {
    throw createInvalidTokenError();
  }

  if (!isAuthTokenPayload(decoded)) {
    throw createInvalidTokenError();
  }

  return decoded;
};
