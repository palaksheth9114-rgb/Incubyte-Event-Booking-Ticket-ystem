import { Request, Response } from 'express';
import {
  getUserProfile,
  loginUser,
  registerUser,
  updateUserProfile,
} from '../services/authService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const requireAuthenticatedUserId = (req: Request): string => {
  if (!req.user?.userId) {
    throw new AppError('Authentication required', 401);
  }
  return req.user.userId;
};

/**
 * Handles POST /api/auth/register.
 */
export const register = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const result = await registerUser(req.body);
    res.status(201).json({
      success: true,
      data: result,
    });
  }
);

/**
 * Handles POST /api/auth/login.
 */
export const login = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const result = await loginUser(req.body);
    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

/**
 * Handles GET /api/auth/profile.
 */
export const getProfile = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const user = await getUserProfile(userId);
    res.status(200).json({
      success: true,
      data: { user },
    });
  }
);

/**
 * Handles PATCH /api/auth/profile.
 */
export const updateProfile = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const user = await updateUserProfile(userId, req.body);
    res.status(200).json({
      success: true,
      data: { user },
    });
  }
);
