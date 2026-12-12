const VALID_NODE_ENVS = ['development', 'test', 'production'] as const;
const VALID_MONGO_PROTOCOLS = ['mongodb://', 'mongodb+srv://'] as const;

const MIN_JWT_SECRET_LENGTH = 16;
const PORT_RANGE = { min: 1, max: 65535 } as const;

const DEFAULTS = {
    nodeEnv: 'development',
    port: 5000,
    jwtExpiresIn: '1d',
    clientUrl: 'http://localhost:5173',
} as const;

export type NodeEnv = (typeof VALID_NODE_ENVS)[number];

export interface EnvConfig {
    nodeEnv: NodeEnv;
    port: number;
    mongoUri: string;
    jwtSecret: string;
    jwtExpiresIn: string;
    clientUrl: string;
}

const trimValue = (value: string | undefined): string => value?.trim() ?? '';

const requireNonEmpty = (value: string | undefined, name: string): string => {
    const trimmed = trimValue(value);
    if (!trimmed) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return trimmed;
};

const optionalWithDefault = (
  value: string | undefined,
    defaultValue: string
): string => {
    const trimmed = trimValue(value);
    return trimmed || defaultValue;
};

const parseNodeEnv = (value: string | undefined): NodeEnv => {
    const env = optionalWithDefault(value, DEFAULTS.nodeEnv);
    const matchedEnv = VALID_NODE_ENVS.find((allowed) => allowed === env);
    if (!matchedEnv) {
        throw new Error(
            `Invalid NODE_ENV "${env}". Expected one of: ${VALID_NODE_ENVS.join(', ')}`
        );
    }
    return matchedEnv;
};

const parsePort = (value: string | undefined): number => {
    const rawPort = trimValue(value);
    if (!rawPort) {
        return DEFAULTS.port;
    }

    const port = Number(rawPort);
    if (
        !/^\d+$/.test(rawPort) ||
        port < PORT_RANGE.min ||
        port > PORT_RANGE.max
    ) {
        throw new Error(
            `Invalid PORT "${rawPort}". Must be an integer between ${PORT_RANGE.min} and ${PORT_RANGE.max}.`
        );
    }

    return port;
};

export const parseMongoUri = (
    value: string | undefined,
    variableName = 'MONGO_URI'
): string => {
    const mongoUri = requireNonEmpty(value, variableName);
    const hasValidProtocol = VALID_MONGO_PROTOCOLS.some((protocol) =>
        mongoUri.startsWith(protocol)
    );
    if (!hasValidProtocol) {
        throw new Error(
            `Invalid ${variableName}: must start with "${VALID_MONGO_PROTOCOLS.join('" or "')}".`
        );
    }
    return mongoUri;
};

const parseJwtSecret = (value: string | undefined): string => {
    const jwtSecret = requireNonEmpty(value, 'JWT_SECRET');
    if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
        throw new Error(
            `Invalid JWT_SECRET: must be at least ${MIN_JWT_SECRET_LENGTH} characters long.`
        );
    }
    return jwtSecret;
};

/**
 * Validates and normalizes environment variables into a typed configuration object.
 */
export const validateEnv = (
  rawEnv: NodeJS.ProcessEnv = process.env
): EnvConfig => {
    return {
        nodeEnv: parseNodeEnv(rawEnv.NODE_ENV),
        port: parsePort(rawEnv.PORT),
        mongoUri: parseMongoUri(rawEnv.MONGO_URI),
        jwtSecret: parseJwtSecret(rawEnv.JWT_SECRET),
        jwtExpiresIn: optionalWithDefault(
            rawEnv.JWT_EXPIRES_IN,
            DEFAULTS.jwtExpiresIn
        ),
        clientUrl: optionalWithDefault(rawEnv.CLIENT_URL, DEFAULTS.clientUrl),
    };
};
