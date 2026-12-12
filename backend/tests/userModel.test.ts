import bcrypt from 'bcryptjs';
import { User, UserRole } from '../src/models/User';
import { comparePassword, hashPassword } from '../src/utils/password';

describe('User Model and Password Hashing', () => {
  describe('Password hashing utilities', () => {
    it('hashes a plain-text password into a valid bcrypt hash', async () => {
      const hashed = await hashPassword('StrongPass123!');

      expect(hashed).not.toBe('StrongPass123!');
      expect(hashed.startsWith('$2')).toBe(true);
      await expect(bcrypt.compare('StrongPass123!', hashed)).resolves.toBe(true);
    });

    it('produces unique hashes for the same password due to random salting', async () => {
      const hashA = await hashPassword('SamePassword123!');
      const hashB = await hashPassword('SamePassword123!');

      expect(hashA).not.toBe(hashB);
    });

    it('returns true for matching password and false for wrong password', async () => {
      const hashed = await hashPassword('CorrectPass123!');

      await expect(comparePassword('CorrectPass123!', hashed)).resolves.toBe(true);
      await expect(comparePassword('WrongPass123!', hashed)).resolves.toBe(false);
    });

    it('rejects empty or whitespace-only passwords when hashing', async () => {
      await expect(hashPassword('')).rejects.toThrow(/password/i);
      await expect(hashPassword('   ')).rejects.toThrow(/password/i);
    });
  });

  describe('User schema validation', () => {
    const validUserData = {
      name: '  Palak Sheth  ',
      email: '  PALAK@Example.com  ',
      password: 'Password123!',
    };

    it('creates a valid user document with trimmed name, lowercase email, and default role', () => {
      const user = new User(validUserData);
      const validationError = user.validateSync();

      expect(validationError).toBeUndefined();
      expect(user.name).toBe('Palak Sheth');
      expect(user.email).toBe('palak@example.com');
      expect(user.role).toBe(UserRole.USER);
    });

    it('accepts admin role when explicitly specified', () => {
      const adminUser = new User({
        ...validUserData,
        role: UserRole.ADMIN,
      });

      expect(adminUser.validateSync()).toBeUndefined();
      expect(adminUser.role).toBe(UserRole.ADMIN);
    });

    it('fails validation when required fields are missing', () => {
      const emptyUser = new User({});
      const error = emptyUser.validateSync();

      expect(error).toBeDefined();
      expect(error?.errors.name).toBeDefined();
      expect(error?.errors.email).toBeDefined();
      expect(error?.errors.password).toBeDefined();
    });

    it('fails validation for invalid email format', () => {
      const invalidEmailUser = new User({
        ...validUserData,
        email: 'not-an-email',
      });
      const error = invalidEmailUser.validateSync();

      expect(error).toBeDefined();
      expect(error?.errors.email).toBeDefined();
    });

    it('fails validation when password is shorter than 8 characters', () => {
      const shortPasswordUser = new User({
        ...validUserData,
        password: 'short',
      });
      const error = shortPasswordUser.validateSync();

      expect(error).toBeDefined();
      expect(error?.errors.password).toBeDefined();
    });

    it('fails validation when role is invalid', () => {
      const invalidRoleUser = new User({
        ...validUserData,
        role: 'superadmin',
      });
      const error = invalidRoleUser.validateSync();

      expect(error).toBeDefined();
      expect(error?.errors.role).toBeDefined();
    });

    it('configures unique email index and hides password by default', () => {
      const emailPath = User.schema.path('email');
      const passwordPath = User.schema.path('password');

      expect(emailPath.options.unique).toBe(true);
      expect(passwordPath.options.select).toBe(false);
    });

    it('strips password and __v when serialized to JSON', () => {
      const user = new User(validUserData);
      const serialized = user.toJSON() as unknown as Record<string, unknown>;

      expect(serialized.name).toBe('Palak Sheth');
      expect(serialized.email).toBe('palak@example.com');
      expect(serialized.password).toBeUndefined();
      expect(serialized.__v).toBeUndefined();
    });

    it('verifies candidate password using user.comparePassword instance method', async () => {
      const hashedPassword = await hashPassword('Password123!');
      const user = new User({
        ...validUserData,
        password: hashedPassword,
      });

      await expect(user.comparePassword('Password123!')).resolves.toBe(true);
      await expect(user.comparePassword('WrongPassword!')).resolves.toBe(false);
    });
  });
});
