import { Server } from 'http';
import dotenv from 'dotenv';
import { createApp } from './app';
import { connectDB, disconnectDB } from './config/db';
import { validateEnv } from './config/env';

dotenv.config();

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
  await new Promise<void>((resolve, reject) => {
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

  await disconnectDB();
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}
