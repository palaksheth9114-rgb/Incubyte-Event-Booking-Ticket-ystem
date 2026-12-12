import bcrypt from 'bcryptjs';

const BCRYPT_SALT_ROUNDS = 10;

const isBlank = (value: string): boolean => !value || !value.trim();

/**
 * Hashes a plain-text password using bcrypt with an automatically generated salt.
 */
export const hashPassword = async (plainPassword: string): Promise<string> => {
  if (isBlank(plainPassword)) {
    throw new Error('Password cannot be empty.');
  }

  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
};

/**
 * Compares a plain-text candidate password against a stored bcrypt hash.
 */
export const comparePassword = async (
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> => {
  if (isBlank(plainPassword) || isBlank(hashedPassword)) {
    return false;
  }

  return bcrypt.compare(plainPassword, hashedPassword);
};
