import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import adminRoutes from './routes/adminRoutes';
import authRoutes from './routes/authRoutes';
import bookingRoutes from './routes/bookingRoutes';
import eventRoutes from './routes/eventRoutes';
import paymentRoutes from './routes/paymentRoutes';

const DEFAULT_CLIENT_URL = 'http://localhost:5173';

const resolveCorsOrigin = (clientUrl?: string): string => {
  const configured = (clientUrl ?? process.env.CLIENT_URL ?? '').trim();
  return configured || DEFAULT_CLIENT_URL;
};

/**
 * Creates and configures the Express application with CORS, JSON parsing,
 * base routes, and centralized error handling.
 */
export const createApp = (clientUrl?: string): Application => {
  const app: Application = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: resolveCorsOrigin(clientUrl),
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

const app: Application = createApp();

export default app;
