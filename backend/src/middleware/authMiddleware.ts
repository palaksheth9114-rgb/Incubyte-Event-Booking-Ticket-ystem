import { NextFunction, Request, RequestHandler, Response } from 'express';
import { UserRole } from '../models/User';
import { AppError } from '../utils/AppError';
import { verifyToken } from '../utils/jwt';

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

const BEARER_SCHEME = 'Bearer';
const AUTH_MESSAGES = {
  AUTHENTICATION_REQUIRED: 'Authentication required',
  FORBIDDEN: 'Forbidden: you do not have permission for this action',
} as const;
const AUTH_STATUS = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
} as const;

const createAuthRequiredError = (): AppError =>
  new AppError(AUTH_MESSAGES.AUTHENTICATION_REQUIRED, AUTH_STATUS.UNAUTHORIZED);

/**
 * Extracts the authenticated user ID from req.user or throws a 401 AppError.
 */
export const requireAuthenticatedUserId = (req: Request): string => {
  if (!req.user?.userId) {
    throw createAuthRequiredError();
  }
  return req.user.userId;
};

const extractBearerToken = (authorizationHeader?: string): string | null => {
  if (!authorizationHeader) {
    return null;
  }

  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== BEARER_SCHEME || !parts[1]) {
    return null;
  }

  return parts[1];
};

/**
 * Verifies the Bearer JWT from the Authorization header and attaches req.user.
 */
export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    next(createAuthRequiredError());
    return;
  }

  try {
    const payload = verifyToken(token);
    req.user = {
      userId: payload.userId,
      role: payload.role,
    };
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Restricts route access to users possessing one of the allowed roles.
 */
export const authorize = (...allowedRoles: UserRole[]): RequestHandler => {
  const allowedRoleSet = new Set<UserRole>(allowedRoles);

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(createAuthRequiredError());
      return;
    }

    if (!allowedRoleSet.has(req.user.role)) {
      next(new AppError(AUTH_MESSAGES.FORBIDDEN, AUTH_STATUS.FORBIDDEN));
      return;
    }

    next();
  };
};
