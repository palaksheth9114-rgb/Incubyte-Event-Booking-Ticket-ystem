import mongoose from 'mongoose';
import { parseMongoUri } from './env';

/**
 * Establishes a MongoDB connection using the provided URI or process.env.MONGO_URI.
 */
export const connectDB = async (mongoUri?: string): Promise<void> => {
    if (mongoose.connection.readyState === mongoose.STATES.connected) {
      return;
    }

    const validUri = parseMongoUri(mongoUri ?? process.env.MONGO_URI);

    try {
      const conn = await mongoose.connect(validUri);
      const host = conn.connection?.host ?? 'unknown';
      console.log(`MongoDB connected: ${host}`);
    } catch (error) {
      console.error('MongoDB connection error:', error);
      throw error;
    }
  };

  /**
   * Closes the active MongoDB connection if one is currently open.
   */
  export const disconnectDB = async (): Promise<void> => {
      if (mongoose.connection.readyState === mongoose.STATES.disconnected) {
        return;
      }

      try {
        await mongoose.disconnect();
        console.log('MongoDB disconnected.');
      } catch (error) {
        console.error('MongoDB disconnection error:', error);
        throw error;
      }
    };