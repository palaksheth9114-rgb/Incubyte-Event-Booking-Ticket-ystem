import request from 'supertest';
import app, { createApp } from '../src/app';
import * as db from '../src/config/db';
import * as env from '../src/config/env';
import { shutdownServer, startServer } from '../src/server';

describe('Express App and Server Wiring', () => {
  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Express app setup', () => {
    it('returns 200 OK from GET /health', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
    });

    it('applies configured CORS origin header via createApp', async () => {
      const customApp = createApp('https://events.example.com');

      const res = await request(customApp)
        .get('/health')
        .set('Origin', 'https://events.example.com');

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe(
        'https://events.example.com'
      );
    });

    it('returns 404 JSON for unknown routes using wired notFoundHandler', async () => {
      const res = await request(app).get('/api/non-existent');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/\/api\/non-existent/);
    });

    it('returns 400 JSON for malformed JSON payloads using wired errorHandler', async () => {
      const res = await request(app)
        .post('/health')
        .set('Content-Type', 'application/json')
        .send('{"broken": ');

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        message: 'Invalid JSON payload',
      });
    });
  });

  describe('Server lifecycle', () => {
    it('validates env, connects to MongoDB, starts HTTP server, and shuts down cleanly', async () => {
      const mockConfig: env.EnvConfig = {
        nodeEnv: 'test',
        port: 0,
        mongoUri: 'mongodb://localhost:27017/event_ticket_booking_test',
        jwtSecret: 'super_secret_jwt_key_12345',
        jwtExpiresIn: '1d',
        clientUrl: 'http://localhost:5173',
      };

      const validateSpy = jest
        .spyOn(env, 'validateEnv')
        .mockReturnValue(mockConfig);
      const connectSpy = jest.spyOn(db, 'connectDB').mockResolvedValue();
      const disconnectSpy = jest.spyOn(db, 'disconnectDB').mockResolvedValue();

      const server = await startServer();

      try {
        expect(validateSpy).toHaveBeenCalledTimes(1);
        expect(connectSpy).toHaveBeenCalledWith(mockConfig.mongoUri);
        expect(server.listening).toBe(true);
      } finally {
        await shutdownServer(server);
      }

      expect(disconnectSpy).toHaveBeenCalledTimes(1);
      expect(server.listening).toBe(false);
    });

    it('fails startup without connecting to DB when env validation throws', async () => {
      jest
        .spyOn(env, 'validateEnv')
        .mockImplementation(() => {
          throw new Error('Missing required environment variable: MONGO_URI');
        });
      const connectSpy = jest.spyOn(db, 'connectDB');

      await expect(startServer()).rejects.toThrow(/MONGO_URI/);
      expect(connectSpy).not.toHaveBeenCalled();
    });

    it('fails startup when MongoDB connection fails', async () => {
      jest.spyOn(env, 'validateEnv').mockReturnValue({
        nodeEnv: 'test',
        port: 0,
        mongoUri: 'mongodb://localhost:27017/event_ticket_booking_test',
        jwtSecret: 'super_secret_jwt_key_12345',
        jwtExpiresIn: '1d',
        clientUrl: 'http://localhost:5173',
      });
      jest
        .spyOn(db, 'connectDB')
        .mockRejectedValue(new Error('MongoDB unreachable'));

      await expect(startServer()).rejects.toThrow('MongoDB unreachable');
    });
  });
});
