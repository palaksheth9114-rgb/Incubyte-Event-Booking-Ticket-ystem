import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

/**
 * Creates and configures the Express application with CORS, JSON parsing,
 * base routes, and centralized error handling.
 */
export const createApp = (clientUrl?: string): Application => {
  const app: Application = express();

  app.use(
    cors({
      origin: clientUrl ?? process.env.CLIENT_URL ?? 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

const app: Application = createApp();

export default app;
