import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

/**
 * Hashes a plain-text password using bcrypt with an automatically generated salt.
 */
export const hashPassword = async (plainPassword: string): Promise<string> => {
  if (!plainPassword || !plainPassword.trim()) {
    throw new Error('Password cannot be empty.');
  }

  return bcrypt.hash(plainPassword, SALT_ROUNDS);
};

/**
 * Compares a plain-text candidate password against a stored bcrypt hash.
 */
export const comparePassword = async (
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> => {
  if (!plainPassword || !hashedPassword) {
    return false;
  }

  return bcrypt.compare(plainPassword, hashedPassword);
};
