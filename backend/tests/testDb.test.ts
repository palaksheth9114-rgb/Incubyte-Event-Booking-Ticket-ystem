import mongoose from 'mongoose';
import {
    resolveTestMongoUri,
    connectTestDB,
    clearTestDB,
    disconnectTestDB,
} from '../src/config/testDb';

describe('Separate Test Database Configuration', () => {
    const originalEnv = process.env;

    const validTestEnv: NodeJS.ProcessEnv = {
        NODE_ENV: 'test',
        MONGO_URI: 'mongodb://localhost:27017/event_ticket_booking_dev',
        MONGO_URI_TEST: 'mongodb://localhost:27017/event_ticket_booking_test',
    };

    const setConnectionReadyState = (state: number): void => {
        Object.defineProperty(mongoose.connection, 'readyState', {
            value: state,
            configurable: true,
            writable: true,
        });
    };

    const setMockCollections = (collections: Record<string, unknown>): void => {
        Object.defineProperty(mongoose.connection, 'collections', {
            value: collections,
            configurable: true,
            writable: true,
        });
    };

    beforeEach(() => {
        process.env = { ...originalEnv };
        setConnectionReadyState(0);
        setMockCollections({});
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        process.env = originalEnv;
        setConnectionReadyState(0);
        setMockCollections({});
        jest.restoreAllMocks();
    });

    describe('positive cases', () => {
        it('resolves MONGO_URI_TEST when NODE_ENV is test and URI differs from MONGO_URI', () => {
            const testUri = resolveTestMongoUri(validTestEnv);

            expect(testUri).toBe('mongodb://localhost:27017/event_ticket_booking_test');
        });

        it('connects to the test database using MONGO_URI_TEST', async () => {
            const connectSpy = jest
                .spyOn(mongoose, 'connect')
                .mockResolvedValue(mongoose);

            await connectTestDB(validTestEnv);

            expect(connectSpy).toHaveBeenCalledTimes(1);
            expect(connectSpy).toHaveBeenCalledWith(
                'mongodb://localhost:27017/event_ticket_booking_test'
            );
        });

        it('clears all collections when NODE_ENV is test and database is connected', async () => {
            process.env.NODE_ENV = 'test';
            setConnectionReadyState(1);

            const usersDeleteMany = jest.fn().mockResolvedValue({ deletedCount: 2 });
            const eventsDeleteMany = jest.fn().mockResolvedValue({ deletedCount: 1 });

            setMockCollections({
                users: { deleteMany: usersDeleteMany },
                events: { deleteMany: eventsDeleteMany },
            });

            await clearTestDB();

            expect(usersDeleteMany).toHaveBeenCalledWith({});
            expect(eventsDeleteMany).toHaveBeenCalledWith({});
        });

        it('disconnects from the test database when a connection is active', async () => {
            setConnectionReadyState(1);
            const disconnectSpy = jest
                .spyOn(mongoose, 'disconnect')
                .mockResolvedValue(undefined);

            await disconnectTestDB();

            expect(disconnectSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe('negative cases', () => {
        it('throws an error when NODE_ENV is not test', () => {
            expect(() =>
                resolveTestMongoUri({
                    ...validTestEnv,
                    NODE_ENV: 'development',
                })
            ).toThrow(/NODE_ENV/i);

            expect(() =>
                resolveTestMongoUri({
                    ...validTestEnv,
                    NODE_ENV: 'production',
                })
            ).toThrow(/NODE_ENV/i);
        });

        it('throws an error when MONGO_URI_TEST is missing', () => {
            const envWithoutTestUri = {
                ...validTestEnv,
                MONGO_URI_TEST: undefined,
            };

            expect(() => resolveTestMongoUri(envWithoutTestUri)).toThrow(
                /MONGO_URI_TEST/i
            );
        });

        it('throws an error when MONGO_URI_TEST has an invalid protocol', () => {
            expect(() =>
                resolveTestMongoUri({
                    ...validTestEnv,
                    MONGO_URI_TEST: 'http://localhost:27017/test_db',
                })
            ).toThrow(/MONGO_URI_TEST/i);
        });

        it('throws an error when MONGO_URI_TEST matches MONGO_URI', () => {
            expect(() =>
                resolveTestMongoUri({
                    NODE_ENV: 'test',
                    MONGO_URI: 'mongodb://localhost:27017/event_ticket_booking_dev',
                    MONGO_URI_TEST: 'mongodb://localhost:27017/event_ticket_booking_dev',
                })
            ).toThrow(/different/i);
        });

        it('throws an error when clearTestDB is called outside test environment', async () => {
            process.env.NODE_ENV = 'development';
            setConnectionReadyState(1);

            const usersDeleteMany = jest.fn();
            setMockCollections({
                users: { deleteMany: usersDeleteMany },
            });

            await expect(clearTestDB()).rejects.toThrow(/NODE_ENV/i);
            expect(usersDeleteMany).not.toHaveBeenCalled();
        });
    });

    describe('edge cases', () => {
        it('trims whitespace and still prevents matching MONGO_URI', () => {
            const trimmed = resolveTestMongoUri({
                NODE_ENV: 'test',
                MONGO_URI: 'mongodb://localhost:27017/event_ticket_booking_dev',
                MONGO_URI_TEST: '  mongodb://localhost:27017/event_ticket_booking_test  ',
            });

            expect(trimmed).toBe('mongodb://localhost:27017/event_ticket_booking_test');

            expect(() =>
                resolveTestMongoUri({
                    NODE_ENV: 'test',
                    MONGO_URI: '  mongodb://localhost:27017/shared_db ',
                    MONGO_URI_TEST: 'mongodb://localhost:27017/shared_db  ',
                })
            ).toThrow(/different/i);
        });

        it('throws an error when MONGO_URI_TEST is whitespace only', () => {
            expect(() =>
                resolveTestMongoUri({
                    ...validTestEnv,
                    MONGO_URI_TEST: '   ',
                })
            ).toThrow(/MONGO_URI_TEST/i);
        });

        it('does nothing when clearTestDB is called while disconnected', async () => {
            process.env.NODE_ENV = 'test';
            setConnectionReadyState(0);

            const usersDeleteMany = jest.fn();
            setMockCollections({
                users: { deleteMany: usersDeleteMany },
            });

            await expect(clearTestDB()).resolves.toBeUndefined();
            expect(usersDeleteMany).not.toHaveBeenCalled();
        });

        it('does not call mongoose.disconnect when already disconnected', async () => {
            setConnectionReadyState(0);
            const disconnectSpy = jest.spyOn(mongoose, 'disconnect');

            await disconnectTestDB();

            expect(disconnectSpy).not.toHaveBeenCalled();
        });
    });
});