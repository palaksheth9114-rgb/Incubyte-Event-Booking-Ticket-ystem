import mongoose from 'mongoose';
import { User, UserDocument, UserRole } from '../models/User';
import { AppError } from '../utils/AppError';
import { generateToken } from '../utils/jwt';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  name?: string;
  email?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AuthResponse {
  user: UserProfile;
  token: string;
}

const DUPLICATE_KEY_ERROR_CODE = 11000;

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR_CODE;

const toUserProfile = (user: UserDocument): UserProfile => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: user.role,
  ...(user.createdAt ? { createdAt: user.createdAt } : {}),
  ...(user.updatedAt ? { updatedAt: user.updatedAt } : {}),
});

const findUserOrThrow = async (userId: string): Promise<UserDocument> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError('User not found', 404);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
};

/**
 * Registers a new standard user account and returns the sanitized profile + JWT.
 */
export const registerUser = async (
  input: RegisterInput
): Promise<AuthResponse> => {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    throw new AppError('Email is already registered', 409);
  }

  try {
    const user = await User.create({
      name: input.name.trim(),
      email: normalizedEmail,
      password: input.password,
      role: UserRole.USER,
    });

    const token = generateToken({
      userId: String(user._id),
      role: user.role,
    });

    return {
      user: toUserProfile(user),
      token,
    };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError('Email is already registered', 409);
    }
    throw error;
  }
};

/**
 * Authenticates a user by email and password and issues a JWT access token.
 */
export const loginUser = async (input: LoginInput): Promise<AuthResponse> => {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !(await user.comparePassword(input.password))) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = generateToken({
    userId: String(user._id),
    role: user.role,
  });

  return {
    user: toUserProfile(user),
    token,
  };
};

/**
 * Fetches the authenticated user's sanitized profile.
 */
export const getUserProfile = async (userId: string): Promise<UserProfile> => {
  const user = await findUserOrThrow(userId);
  return toUserProfile(user);
};

/**
 * Updates the authenticated user's name and/or email while preventing duplicate emails.
 */
export const updateUserProfile = async (
  userId: string,
  updates: UpdateProfileInput
): Promise<UserProfile> => {
  const user = await findUserOrThrow(userId);

  if (updates.email !== undefined) {
    const normalizedEmail = updates.email.trim().toLowerCase();
    if (normalizedEmail !== user.email) {
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing && String(existing._id) !== String(user._id)) {
        throw new AppError('Email is already registered', 409);
      }
      user.email = normalizedEmail;
    }
  }

  if (updates.name !== undefined) {
    user.name = updates.name.trim();
  }

  try {
    await user.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError('Email is already registered', 409);
    }
    throw error;
  }

  return toUserProfile(user);
};
