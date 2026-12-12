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
const EMAIL_CONFLICT_MESSAGE = 'Email is already registered';

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const createEmailConflictError = (): AppError =>
  new AppError(EMAIL_CONFLICT_MESSAGE, 409);

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR_CODE;

const withDuplicateEmailHandling = async <T>(
  operation: () => Promise<T>
): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw createEmailConflictError();
    }
    throw error;
  }
};

const toUserProfile = (user: UserDocument): UserProfile => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: user.role,
  ...(user.createdAt ? { createdAt: user.createdAt } : {}),
  ...(user.updatedAt ? { updatedAt: user.updatedAt } : {}),
});

const buildAuthResponse = (user: UserDocument): AuthResponse => ({
  user: toUserProfile(user),
  token: generateToken({
    userId: String(user._id),
    role: user.role,
  }),
});

const ensureEmailAvailable = async (
  email: string,
  excludeUserId?: string
): Promise<void> => {
  const existing = await User.findOne({ email });
  if (!existing) {
    return;
  }

  if (!excludeUserId || String(existing._id) !== excludeUserId) {
    throw createEmailConflictError();
  }
};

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
  const normalizedEmail = normalizeEmail(input.email);
  await ensureEmailAvailable(normalizedEmail);

  const user = await withDuplicateEmailHandling(() =>
    User.create({
      name: input.name.trim(),
      email: normalizedEmail,
      password: input.password,
      role: UserRole.USER,
    })
  );

  return buildAuthResponse(user);
};

/**
 * Authenticates a user by email and password and issues a JWT access token.
 */
export const loginUser = async (input: LoginInput): Promise<AuthResponse> => {
  const normalizedEmail = normalizeEmail(input.email);
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !(await user.comparePassword(input.password))) {
    throw new AppError('Invalid email or password', 401);
  }

  return buildAuthResponse(user);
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
    const normalizedEmail = normalizeEmail(updates.email);
    if (normalizedEmail !== user.email) {
      await ensureEmailAvailable(normalizedEmail, String(user._id));
      user.email = normalizedEmail;
    }
  }

  if (updates.name !== undefined) {
    user.name = updates.name.trim();
  }

  await withDuplicateEmailHandling(() => user.save());

  return toUserProfile(user);
};
