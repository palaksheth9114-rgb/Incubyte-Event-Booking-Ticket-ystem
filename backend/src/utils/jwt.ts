import jwt, { SignOptions } from 'jsonwebtoken';
import { UserRole } from '../models/User';
import { AppError } from './AppError';

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export interface TokenOptions {
  secret?: string;
  expiresIn?: string;
}

const DEFAULT_EXPIRES_IN = '1d';
const VALID_ROLES = new Set<string>(Object.values(UserRole));

const resolveJwtSecret = (secretOverride?: string): string => {
  const secret = (secretOverride ?? process.env.JWT_SECRET ?? '').trim();
  if (!secret) {
    throw new Error('Missing JWT_SECRET configuration.');
  }
  return secret;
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
  payload: { userId: string; role: UserRole },
  options: TokenOptions = {}
): string => {
  if (!payload.userId || !payload.userId.trim()) {
    throw new Error('Cannot generate token without a valid userId.');
  }

  const secret = resolveJwtSecret(options.secret);
  const expiresIn =
    (options.expiresIn ?? process.env.JWT_EXPIRES_IN ?? '').trim() ||
    DEFAULT_EXPIRES_IN;

  return jwt.sign(
    { userId: payload.userId, role: payload.role },
    secret,
    { expiresIn: expiresIn as SignOptions['expiresIn'] }
  );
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
    throw new AppError('Invalid or expired authentication token', 401);
  }

  const secret = resolveJwtSecret(secretOverride);

  try {
    const decoded = jwt.verify(trimmedToken, secret);
    if (!isAuthTokenPayload(decoded)) {
      throw new AppError('Invalid or expired authentication token', 401);
    }
    return decoded;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Invalid or expired authentication token', 401);
  }
};
