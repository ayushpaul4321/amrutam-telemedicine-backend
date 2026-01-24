export * from './database';
export * from './validation';
export * from './migrations';
export * from './event-bus';
export * from './event-bus-manager';
export * from './event-bus-service';
export * from './cache';
export * from './observability';
export * from './circuit-breaker';
export * from './retry';
export * from './graceful-shutdown';
export * from './health-check';
export * from './saga';
export * from './resilience';
export * from './backup';
export * from './disaster-recovery';
export * from './security';
export { v4 as uuid } from 'uuid';
export declare class ValidationError extends Error {
    field?: string | undefined;
    constructor(message: string, field?: string | undefined);
}
export declare class DatabaseError extends Error {
    originalError?: Error | undefined;
    constructor(message: string, originalError?: Error | undefined);
}
export declare class NotFoundError extends Error {
    constructor(resource: string, id: string);
}
export declare class ConflictError extends Error {
    constructor(message: string);
}
export declare class ConfigHelper {
    static getDatabaseConfig(): {
        host: string;
        port: number;
        database: string;
        username: string;
        password: string;
        ssl: boolean;
        pool: {
            min: number;
            max: number;
            idleTimeoutMillis: number;
            connectionTimeoutMillis: number;
        };
    };
    static getJwtConfig(): {
        secret: string;
        accessTokenExpiry: string;
        refreshTokenExpiry: string;
    };
    static getRedisConfig(): {
        host: string;
        port: number;
        password: string | undefined;
        db: number;
    };
}
//# sourceMappingURL=index.d.ts.map