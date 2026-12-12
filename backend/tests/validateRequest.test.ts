import express, { Request, Response } from 'express';
import request from 'supertest';
import { z } from 'zod';
import { errorHandler } from '../src/middleware/errorHandler';
import { validateRequest } from '../src/middleware/validateRequest';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());

  const createItemSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    quantity: z.number().int().positive('Quantity must be a positive integer'),
  });

  const querySchema = z.object({
    page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  });

  const paramsSchema = z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/, 'Invalid ID format'),
  });

  app.post(
    '/items',
    validateRequest({ body: createItemSchema }),
    (req: Request, res: Response) => {
      res.status(200).json({ body: req.body });
    }
  );

  app.get(
    '/items',
    validateRequest({ query: querySchema }),
    (req: Request, res: Response) => {
      res.status(200).json({ query: req.query });
    }
  );

  app.get(
    '/items/:id',
    validateRequest({ params: paramsSchema }),
    (req: Request, res: Response) => {
      res.status(200).json({ params: req.params });
    }
  );

  app.post(
    '/items/:id',
    validateRequest({ params: paramsSchema, body: createItemSchema }),
    (req: Request, res: Response) => {
      res.status(200).json({ params: req.params, body: req.body });
    }
  );

  app.get('/no-schemas', validateRequest({}), (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  app.use(errorHandler);
  return app;
};

describe('Request Validation Middleware', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  describe('positive cases', () => {
    it('validates and sanitizes req.body on valid input', async () => {
      const app = buildTestApp();

      const res = await request(app)
        .post('/items')
        .send({ name: '  VIP Pass  ', quantity: 3 });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        body: { name: 'VIP Pass', quantity: 3 },
      });
    });

    it('validates and coerces req.query with defaults', async () => {
      const app = buildTestApp();

      const defaultRes = await request(app).get('/items');
      expect(defaultRes.status).toBe(200);
      expect(defaultRes.body).toEqual({ query: { page: 1 } });

      const customRes = await request(app).get('/items?page=4');
      expect(customRes.status).toBe(200);
      expect(customRes.body).toEqual({ query: { page: 4 } });
    });

    it('validates req.params successfully', async () => {
      const app = buildTestApp();
      const validId = '507f1f77bcf86cd799439011';

      const res = await request(app).get(`/items/${validId}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ params: { id: validId } });
    });

    it('validates multiple request targets together', async () => {
      const app = buildTestApp();
      const validId = '507f1f77bcf86cd799439011';

      const res = await request(app)
        .post(`/items/${validId}`)
        .send({ name: 'Early Bird', quantity: 2 });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        params: { id: validId },
        body: { name: 'Early Bird', quantity: 2 },
      });
    });
  });

  describe('negative cases', () => {
    it('returns 400 with field details when req.body is invalid', async () => {
      const app = buildTestApp();

      const res = await request(app)
        .post('/items')
        .send({ name: 'A', quantity: -1 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Validation failed');
      expect(Array.isArray(res.body.details)).toBe(true);
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            target: 'body',
            field: 'name',
          }),
          expect.objectContaining({
            target: 'body',
            field: 'quantity',
          }),
        ])
      );
    });

    it('returns 400 when req.query fails validation', async () => {
      const app = buildTestApp();

      const res = await request(app).get('/items?page=0');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            target: 'query',
            field: 'page',
          }),
        ])
      );
    });

    it('returns 400 when req.params fails validation', async () => {
      const app = buildTestApp();

      const res = await request(app).get('/items/not-an-object-id');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            target: 'params',
            field: 'id',
          }),
        ])
      );
    });
  });

  describe('edge cases', () => {
    it('passes through cleanly when no schemas are configured', async () => {
      const app = buildTestApp();

      const res = await request(app).get('/no-schemas');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
    });

    it('collects errors across multiple invalid targets in a single response', async () => {
      const app = buildTestApp();

      const res = await request(app)
        .post('/items/bad-id')
        .send({ name: '', quantity: 0 });

      expect(res.status).toBe(400);
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ target: 'params', field: 'id' }),
          expect.objectContaining({ target: 'body', field: 'name' }),
          expect.objectContaining({ target: 'body', field: 'quantity' }),
        ])
      );
    });
  });
});
