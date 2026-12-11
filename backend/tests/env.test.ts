import { validateEnv } from '../src/config/env';

describe('Environment Variable Validation', () => {
    const validEnv: NodeJS.ProcessEnv = {
        NODE_ENV: 'development',
        PORT: '5000',
        MONGO_URI: 'mongodb://localhost:27017/event_ticket_booking',
        JWT_SECRET: 'super_secret_jwt_key_12345',
        JWT_EXPIRES_IN: '1d',
        CLIENT_URL: 'http://localhost:5173',
    };

    describe('positive cases', () => {
        it('returns parsed configuration when all environment variables are valid', () => {
            const config = validateEnv(validEnv);

            expect(config).toEqual({
                nodeEnv: 'development',
                port: 5000,
                mongoUri: 'mongodb://localhost:27017/event_ticket_booking',
                jwtSecret: 'super_secret_jwt_key_12345',
                jwtExpiresIn: '1d',
                clientUrl: 'http://localhost:5173',
            });
        });

        it('applies default values when optional variables are omitted', () => {
            const config = validateEnv({
                MONGO_URI: 'mongodb+srv://cluster.example.com/events',
                JWT_SECRET: 'another_secure_secret_key',
            });

            expect(config).toEqual({
                nodeEnv: 'development',
                port: 5000,
                mongoUri: 'mongodb+srv://cluster.example.com/events',
                jwtSecret: 'another_secure_secret_key',
                jwtExpiresIn: '1d',
                clientUrl: 'http://localhost:5173',
            });
        });
    });

    describe('negative cases', () => {
        it('throws an error when MONGO_URI is missing', () => {
            const envWithoutMongo = { ...validEnv, MONGO_URI: undefined };

            expect(() => validateEnv(envWithoutMongo)).toThrow(/MONGO_URI/i);
        });

        it('throws an error when MONGO_URI has an invalid protocol', () => {
            const envInvalidMongo = { ...validEnv, MONGO_URI: 'http://localhost:27017/db' };

            expect(() => validateEnv(envInvalidMongo)).toThrow(/MONGO_URI/i);
        });

        it('throws an error when JWT_SECRET is missing', () => {
            const envWithoutJwt = { ...validEnv, JWT_SECRET: undefined };

            expect(() => validateEnv(envWithoutJwt)).toThrow(/JWT_SECRET/i);
        });

        it('throws an error when JWT_SECRET is shorter than 16 characters', () => {
            const envShortJwt = { ...validEnv, JWT_SECRET: 'short_key' };

            expect(() => validateEnv(envShortJwt)).toThrow(/JWT_SECRET/i);
        });

        it('throws an error when PORT is not a valid number', () => {
            const envInvalidPort = { ...validEnv, PORT: 'abc' };

            expect(() => validateEnv(envInvalidPort)).toThrow(/PORT/i);
        });

        it('throws an error when NODE_ENV is invalid', () => {
            const envInvalidNodeEnv = { ...validEnv, NODE_ENV: 'staging' };

            expect(() => validateEnv(envInvalidNodeEnv)).toThrow(/NODE_ENV/i);
        });
    });

    describe('edge cases', () => {
        it('throws an error when MONGO_URI is whitespace only', () => {
            const envBlankMongo = { ...validEnv, MONGO_URI: '   ' };

            expect(() => validateEnv(envBlankMongo)).toThrow(/MONGO_URI/i);
        });

        it('throws an error when JWT_SECRET is whitespace only', () => {
            const envBlankJwt = { ...validEnv, JWT_SECRET: '                ' };

            expect(() => validateEnv(envBlankJwt)).toThrow(/JWT_SECRET/i);
        });

        it('throws an error when PORT is outside the valid range (1-65535)', () => {
            expect(() => validateEnv({ ...validEnv, PORT: '0' })).toThrow(/PORT/i);
            expect(() => validateEnv({ ...validEnv, PORT: '65536' })).toThrow(/PORT/i);
        });

        it('trims surrounding whitespace from string variables', () => {
            const config = validateEnv({
                ...validEnv,
                MONGO_URI: '  mongodb://localhost:27017/event_ticket_booking  ',
                JWT_SECRET: '  super_secret_jwt_key_12345  ',
                CLIENT_URL: '  http://localhost:5173  ',
            });

            expect(config.mongoUri).toBe('mongodb://localhost:27017/event_ticket_booking');
            expect(config.jwtSecret).toBe('super_secret_jwt_key_12345');
            expect(config.clientUrl).toBe('http://localhost:5173');
        });
    });
});