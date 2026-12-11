import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db';

describe('MongoDB Connection Configuration', () => {
    const originalMongoUri = process.env.MONGO_URI;

    const setConnectionReadyState = (state: number): void => {
        Object.defineProperty(mongoose.connection, 'readyState', {
            value: state,
            configurable: true,
            writable: true,
        });
    };

    beforeEach(() => {
        setConnectionReadyState(0);
        delete process.env.MONGO_URI;
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        setConnectionReadyState(0);
        if (originalMongoUri === undefined) {
            delete process.env.MONGO_URI;
        } else {
            process.env.MONGO_URI = originalMongoUri;
        }
        jest.restoreAllMocks();
    });

    describe('positive cases', () => {
        it('connects to MongoDB with the provided URI', async () => {
            const connectSpy = jest
                .spyOn(mongoose, 'connect')
                .mockResolvedValue(mongoose);

            await connectDB('mongodb://localhost:27017/event_ticket_booking');

            expect(connectSpy).toHaveBeenCalledTimes(1);
            expect(connectSpy).toHaveBeenCalledWith(
                'mongodb://localhost:27017/event_ticket_booking'
            );
        });

        it('falls back to process.env.MONGO_URI when no URI argument is passed', async () => {
            process.env.MONGO_URI = 'mongodb://localhost:27017/from_env';
            const connectSpy = jest
                .spyOn(mongoose, 'connect')
                .mockResolvedValue(mongoose);

            await connectDB();

            expect(connectSpy).toHaveBeenCalledTimes(1);
            expect(connectSpy).toHaveBeenCalledWith('mongodb://localhost:27017/from_env');
        });

        it('disconnects from MongoDB when a connection is active', async () => {
            setConnectionReadyState(1);
            const disconnectSpy = jest
                .spyOn(mongoose, 'disconnect')
                .mockResolvedValue(undefined);

            await disconnectDB();

            expect(disconnectSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe('negative cases', () => {
        it('throws an error when MONGO_URI is missing', async () => {
            const connectSpy = jest.spyOn(mongoose, 'connect');

            await expect(connectDB()).rejects.toThrow(/MONGO_URI/i);
            expect(connectSpy).not.toHaveBeenCalled();
        });

        it('throws an error when MONGO_URI has an invalid protocol', async () => {
            const connectSpy = jest.spyOn(mongoose, 'connect');

            await expect(
                connectDB('http://localhost:27017/event_ticket_booking')
            ).rejects.toThrow(/MONGO_URI/i);
            expect(connectSpy).not.toHaveBeenCalled();
        });

        it('propagates errors when mongoose.connect fails', async () => {
            jest
                .spyOn(mongoose, 'connect')
                .mockRejectedValue(new Error('Connection refused'));

            await expect(
                connectDB('mongodb://localhost:27017/event_ticket_booking')
            ).rejects.toThrow('Connection refused');
        });

        it('propagates errors when mongoose.disconnect fails', async () => {
            setConnectionReadyState(1);
            jest
                .spyOn(mongoose, 'disconnect')
                .mockRejectedValue(new Error('Disconnect failed'));

            await expect(disconnectDB()).rejects.toThrow('Disconnect failed');
        });
    });

    describe('edge cases', () => {
        it('throws an error when MONGO_URI is whitespace only', async () => {
            const connectSpy = jest.spyOn(mongoose, 'connect');

            await expect(connectDB('   ')).rejects.toThrow(/MONGO_URI/i);
            expect(connectSpy).not.toHaveBeenCalled();
        });

        it('trims surrounding whitespace from MONGO_URI before connecting', async () => {
            const connectSpy = jest
                .spyOn(mongoose, 'connect')
                .mockResolvedValue(mongoose);

            await connectDB('  mongodb://localhost:27017/event_ticket_booking  ');

            expect(connectSpy).toHaveBeenCalledWith(
                'mongodb://localhost:27017/event_ticket_booking'
            );
        });

        it('does not open a new connection when already connected', async () => {
            setConnectionReadyState(1);
            const connectSpy = jest.spyOn(mongoose, 'connect');

            await connectDB('mongodb://localhost:27017/event_ticket_booking');

            expect(connectSpy).not.toHaveBeenCalled();
        });

        it('does not call mongoose.disconnect when already disconnected', async () => {
            setConnectionReadyState(0);
            const disconnectSpy = jest.spyOn(mongoose, 'disconnect');

            await disconnectDB();

            expect(disconnectSpy).not.toHaveBeenCalled();
        });
    });
});