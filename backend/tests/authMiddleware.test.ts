import express, { Request, Response } from 'express';
import request from 'supertest';
import { authenticate, authorize } from '../src/middleware/authMiddleware';
import { errorHandler } from '../src/middleware/errorHandler';
import { UserRole } from '../src/models/User';
import { generateToken } from '../src/utils/jwt';

const buildAuthMiddlewareApp = () => {
  const app = express();
  app.use(express.json());

  app.get('/protected', authenticate, (req: Request, res: Response) => {
    res.status(200).json({ user: req.user });
  });

  app.get(
    '/admin-only',
    authenticate,
    authorize(UserRole.ADMIN),
    (req: Request, res: Response) => {
      res.status(200).json({ ok: true, user: req.user });
    }
  );

  app.get(
    '/member-or-admin',
    authenticate,
    authorize(UserRole.USER, UserRole.ADMIN),
    (req: Request, res: Response) => {
      res.status(200).json({ ok: true, role: req.user?.role });
    }
  );

  app.get(
    '/authorize-without-auth',
    authorize(UserRole.ADMIN),
    (_req: Request, res: Response) => {
      res.status(200).json({ ok: true });
    }
  );

  app.use(errorHandler);
  return app;
};

describe('Authentication and Authorization Middleware', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.JWT_SECRET = 'middleware_test_jwt_secret_12345';
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }

    process.env.NODE_ENV = originalNodeEnv;
  });

  describe('authenticate middleware', () => {
    it('attaches req.user and allows access for a valid Bearer token', async () => {
      const app = buildAuthMiddlewareApp();
      const token = generateToken({
        userId: '507f1f77bcf86cd799439011',
        role: UserRole.USER,
      });

      const res = await request(app)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toEqual({
        userId: '507f1f77bcf86cd799439011',
        role: UserRole.USER,
      });
    });

    it('returns 401 when Authorization header is missing', async () => {
      const app = buildAuthMiddlewareApp();

      const res = await request(app).get('/protected');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('returns 401 when Authorization header is not a Bearer token', async () => {
      const app = buildAuthMiddlewareApp();

      const res = await request(app)
        .get('/protected')
        .set('Authorization', 'Basic abcdef123456');

      expect(res.status).toBe(401);
    });

    it('returns 401 when Bearer token is empty or invalid', async () => {
      const app = buildAuthMiddlewareApp();

      const emptyRes = await request(app)
        .get('/protected')
        .set('Authorization', 'Bearer   ');
      expect(emptyRes.status).toBe(401);

      const invalidRes = await request(app)
        .get('/protected')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(invalidRes.status).toBe(401);
    });
  });

  describe('authorize middleware', () => {
    it('allows access when authenticated user holds an allowed role', async () => {
      const app = buildAuthMiddlewareApp();
      const adminToken = generateToken({
        userId: '507f1f77bcf86cd799439099',
        role: UserRole.ADMIN,
      });

      const res = await request(app)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });

    it('allows access when user matches any of multiple allowed roles', async () => {
      const app = buildAuthMiddlewareApp();
      const userToken = generateToken({
        userId: '507f1f77bcf86cd799439011',
        role: UserRole.USER,
      });

      const res = await request(app)
        .get('/member-or-admin')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.role).toBe(UserRole.USER);
    });

    it('returns 403 Forbidden when user lacks required role', async () => {
      const app = buildAuthMiddlewareApp();
      const userToken = generateToken({
        userId: '507f1f77bcf86cd799439011',
        role: UserRole.USER,
      });

      const res = await request(app)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('returns 401 if authorize runs without prior authentication', async () => {
      const app = buildAuthMiddlewareApp();

      const res = await request(app).get('/authorize-without-auth');

      expect(res.status).toBe(401);
    });
  });
});
