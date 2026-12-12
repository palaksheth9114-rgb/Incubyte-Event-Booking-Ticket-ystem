import jwt from 'jsonwebtoken';
import { UserRole } from '../src/models/User';
import { AppError } from '../src/utils/AppError';
import { generateToken, verifyToken } from '../src/utils/jwt';

describe('JWT Generation and Verification', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
  const testSecret = 'test_jwt_secret_key_for_unit_tests_123';

  beforeEach(() => {
    process.env.JWT_SECRET = testSecret;
    process.env.JWT_EXPIRES_IN = '1h';
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }

    if (originalJwtExpiresIn === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
    }
  });

  describe('positive cases', () => {
    it('generates and verifies a valid JWT with userId and role', () => {
      const token = generateToken({
        userId: '507f1f77bcf86cd799439011',
        role: UserRole.USER,
      });

      const decoded = verifyToken(token);

      expect(typeof token).toBe('string');
      expect(decoded.userId).toBe('507f1f77bcf86cd799439011');
      expect(decoded.role).toBe(UserRole.USER);
      expect(decoded.exp).toBeDefined();
    });

    it('supports explicit secret and expiration overrides', () => {
      const overrideSecret = 'override_secret_key_for_testing_987';
      const token = generateToken(
        { userId: '507f1f77bcf86cd799439012', role: UserRole.ADMIN },
        { secret: overrideSecret, expiresIn: '2h' }
      );

      const decoded = verifyToken(token, overrideSecret);

      expect(decoded.userId).toBe('507f1f77bcf86cd799439012');
      expect(decoded.role).toBe(UserRole.ADMIN);
    });
  });

  describe('negative cases', () => {
    it('throws 401 AppError when verifying a tampered token', () => {
      const token = generateToken({
        userId: '507f1f77bcf86cd799439011',
        role: UserRole.USER,
      });
      const tampered = `${token.slice(0, -4)}abcd`;

      expect(() => verifyToken(tampered)).toThrow(AppError);
      try {
        verifyToken(tampered);
      } catch (error) {
        expect((error as AppError).statusCode).toBe(401);
      }
    });

    it('throws 401 AppError when token is expired', () => {
      const expiredToken = jwt.sign(
        { userId: '507f1f77bcf86cd799439011', role: UserRole.USER },
        testSecret,
        { expiresIn: -10 }
      );

      expect(() => verifyToken(expiredToken)).toThrow(AppError);
      try {
        verifyToken(expiredToken);
      } catch (error) {
        expect((error as AppError).statusCode).toBe(401);
      }
    });

    it('throws 401 AppError when token is signed with a different secret', () => {
      const token = generateToken(
        { userId: '507f1f77bcf86cd799439011', role: UserRole.USER },
        { secret: 'some_other_secret_key_123456' }
      );

      expect(() => verifyToken(token)).toThrow(AppError);
    });

    it('throws an error when JWT_SECRET is missing', () => {
      delete process.env.JWT_SECRET;

      expect(() =>
        generateToken({
          userId: '507f1f77bcf86cd799439011',
          role: UserRole.USER,
        })
      ).toThrow(/JWT_SECRET/i);
    });
  });

  describe('edge cases', () => {
    it('throws 401 AppError for empty or whitespace tokens', () => {
      expect(() => verifyToken('')).toThrow(AppError);
      expect(() => verifyToken('   ')).toThrow(AppError);
    });

    it('throws 401 AppError when decoded token lacks valid userId or role', () => {
      const malformedPayloadToken = jwt.sign(
        { userId: '', role: 'superadmin' },
        testSecret
      );

      expect(() => verifyToken(malformedPayloadToken)).toThrow(AppError);
    });

    it('throws an error when generating a token with empty userId', () => {
      expect(() =>
        generateToken({ userId: '   ', role: UserRole.USER })
      ).toThrow(/userId/i);
    });
  });
});
