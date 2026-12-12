import { Server } from 'http';
import dotenv from 'dotenv';
import { createApp } from './app';
import { connectDB, disconnectDB } from './config/db';
import { validateEnv } from './config/env';

dotenv.config();

const closeHttpServer = (server: Server): Promise<void> =>
  new Promise((resolve, reject) => {
    if (!server.listening) {
      resolve();
      return;
    }

    server.close((err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });

/**
 * Validates environment variables, connects to MongoDB, and starts the HTTP server.
 */
export const startServer = async (): Promise<Server> => {
  const config = validateEnv();
  await connectDB(config.mongoUri);

  const app = createApp(config.clientUrl);

  return new Promise((resolve, reject) => {
    const server = app.listen(config.port, () => {
      console.log(`Server is running on port ${config.port}`);
      resolve(server);
    });

    server.on('error', reject);
  });
};

/**
 * Gracefully closes the HTTP server and disconnects from MongoDB.
 */
export const shutdownServer = async (server: Server): Promise<void> => {
  await closeHttpServer(server);
  await disconnectDB();
};

const registerShutdownHandlers = (server: Server): void => {
  const handleSignal = (signal: NodeJS.Signals) => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    shutdownServer(server)
      .then(() => process.exit(0))
      .catch((error) => {
        console.error('Error during shutdown:', error);
        process.exit(1);
      });
  };

  process.on('SIGINT', handleSignal);
  process.on('SIGTERM', handleSignal);
};

if (require.main === module) {
  startServer()
    .then(registerShutdownHandlers)
    .catch((error) => {
      console.error('Failed to start server:', error);
      process.exit(1);
    });
}
