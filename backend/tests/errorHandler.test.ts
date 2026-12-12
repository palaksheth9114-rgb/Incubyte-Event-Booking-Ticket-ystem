import express, { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { AppError } from '../src/utils/AppError';
import { errorHandler, notFoundHandler } from '../src/middleware/errorHandler';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());

  app.get('/operational', (_req: Request, _res: Response, next: NextFunction) => {
    next(new AppError('Event not found', 404));
  });

  app.get('/validation', (_req: Request, _res: Response, next: NextFunction) => {
    next(new AppError('Validation failed', 400, { field: 'email' }));
  });

  app.get('/crash', (_req: Request, _res: Response, next: NextFunction) => {
    next(new Error('Database credentials leaked'));
  });

  app.post('/echo', (req: Request, res: Response) => {
    res.status(200).json({ received: req.body });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

describe('Centralized Error Handling', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  describe('positive cases', () => {
    it('creates an AppError with statusCode, message, and operational flag', () => {
      const error = new AppError('Unauthorized access', 401, { reason: 'expired' });

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Unauthorized access');
      expect(error.statusCode).toBe(401);
      expect(error.isOperational).toBe(true);
      expect(error.details).toEqual({ reason: 'expired' });
    });

    it('returns structured JSON for operational AppError responses', async () => {
      const app = buildTestApp();

      const res = await request(app).get('/operational');

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        success: false,
        message: 'Event not found',
      });
    });

    it('includes details in JSON response when AppError provides details', async () => {
      const app = buildTestApp();

      const res = await request(app).get('/validation');

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        message: 'Validation failed',
        details: { field: 'email' },
      });
    });

    it('returns 404 JSON from notFoundHandler for unknown routes', async () => {
      const app = buildTestApp();

      const res = await request(app).get('/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/\/does-not-exist/);
    });
  });

  describe('negative cases', () => {
    it('returns 500 with generic message for unexpected errors without leaking details', async () => {
      process.env.NODE_ENV = 'production';
      const app = buildTestApp();

      const res = await request(app).get('/crash');

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        success: false,
        message: 'Internal server error',
      });
      expect(res.body.stack).toBeUndefined();
    });

    it('returns 400 when request body contains malformed JSON', async () => {
      const app = buildTestApp();

      const res = await request(app)
        .post('/echo')
        .set('Content-Type', 'application/json')
        .send('{"invalidJson": ');

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        message: 'Invalid JSON payload',
      });
    });
  });

  describe('edge cases', () => {
    it('defaults statusCode to 500 when omitted or out of HTTP range', () => {
      const defaultError = new AppError('Something went wrong');
      const zeroStatusError = new AppError('Bad status', 0);
      const hugeStatusError = new AppError('Huge status', 999);

      expect(defaultError.statusCode).toBe(500);
      expect(zeroStatusError.statusCode).toBe(500);
      expect(hugeStatusError.statusCode).toBe(500);
    });

    it('includes stack trace only in development environment', async () => {
      process.env.NODE_ENV = 'development';
      const app = buildTestApp();

      const devRes = await request(app).get('/operational');
      expect(devRes.status).toBe(404);
      expect(typeof devRes.body.stack).toBe('string');

      process.env.NODE_ENV = 'production';
      const prodRes = await request(app).get('/operational');
      expect(prodRes.status).toBe(404);
      expect(prodRes.body.stack).toBeUndefined();
    });
  });
});
