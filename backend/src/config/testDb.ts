import mongoose from 'mongoose';
import { connectDB, disconnectDB } from './db';
import { NodeEnv, parseMongoUri } from './env';

const TEST_ENV: NodeEnv = 'test';

const assertTestEnvironment = (nodeEnv: string | undefined): void => {
  if (nodeEnv?.trim() !== TEST_ENV) {
    throw new Error(
      `Test database operations require NODE_ENV to be set to "${TEST_ENV}".`
    );
  }
};

/**
 * Validates and returns the isolated test MongoDB URI from environment variables.
 */
export const resolveTestMongoUri = (
  rawEnv: NodeJS.ProcessEnv = process.env
): string => {
  assertTestEnvironment(rawEnv.NODE_ENV);

  const testUri = parseMongoUri(rawEnv.MONGO_URI_TEST, 'MONGO_URI_TEST');
  const primaryUri = rawEnv.MONGO_URI?.trim();

  if (primaryUri && testUri === primaryUri) {
    throw new Error(
      'MONGO_URI_TEST must be different from MONGO_URI to protect non-test databases.'
    );
  }

  return testUri;
};

/**
 * Connects Mongoose to the isolated test database.
 */
export const connectTestDB = async (
  rawEnv: NodeJS.ProcessEnv = process.env
): Promise<void> => {
  const testUri = resolveTestMongoUri(rawEnv);
  await connectDB(testUri);
};

/**
 * Deletes all documents from every collection in the active test database.
 */
export const clearTestDB = async (): Promise<void> => {
  assertTestEnvironment(process.env.NODE_ENV);

  if (mongoose.connection.readyState !== mongoose.STATES.connected) {
    return;
  }

  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
};

/**
 * Closes the active test database connection.
 */
export const disconnectTestDB = async (): Promise<void> =>
  disconnectDB();
