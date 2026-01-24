"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConfigHelper = exports.ConflictError = exports.NotFoundError = exports.DatabaseError = exports.ValidationError = exports.uuid = void 0;
// Export all utilities
__exportStar(require("./database"), exports);
__exportStar(require("./validation"), exports);
__exportStar(require("./migrations"), exports);
__exportStar(require("./event-bus"), exports);
__exportStar(require("./event-bus-manager"), exports);
__exportStar(require("./event-bus-service"), exports);
__exportStar(require("./cache"), exports);
__exportStar(require("./observability"), exports);
__exportStar(require("./circuit-breaker"), exports);
__exportStar(require("./retry"), exports);
__exportStar(require("./graceful-shutdown"), exports);
__exportStar(require("./health-check"), exports);
__exportStar(require("./saga"), exports);
__exportStar(require("./resilience"), exports);
__exportStar(require("./backup"), exports);
__exportStar(require("./disaster-recovery"), exports);
__exportStar(require("./security"), exports);
// Utility functions
var uuid_1 = require("uuid");
Object.defineProperty(exports, "uuid", { enumerable: true, get: function () { return uuid_1.v4; } });
// Common error classes
class ValidationError extends Error {
    constructor(message, field) {
        super(message);
        this.field = field;
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
class DatabaseError extends Error {
    constructor(message, originalError) {
        super(message);
        this.originalError = originalError;
        this.name = 'DatabaseError';
    }
}
exports.DatabaseError = DatabaseError;
class NotFoundError extends Error {
    constructor(resource, id) {
        super(`${resource} with id ${id} not found`);
        this.name = 'NotFoundError';
    }
}
exports.NotFoundError = NotFoundError;
class ConflictError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ConflictError';
    }
}
exports.ConflictError = ConflictError;
// Environment configuration helper
class ConfigHelper {
    static getDatabaseConfig() {
        return {
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT || '5432'),
            database: process.env.DB_NAME || 'amrutam_telemedicine',
            username: process.env.DB_USER || 'postgres',
            password: process.env.DB_PASSWORD || 'password',
            ssl: process.env.DB_SSL === 'true',
            pool: {
                min: parseInt(process.env.DB_POOL_MIN || '2'),
                max: parseInt(process.env.DB_POOL_MAX || '20'),
                idleTimeoutMillis: parseInt(process.env.DB_POOL_IDLE_TIMEOUT || '10000'),
                connectionTimeoutMillis: parseInt(process.env.DB_POOL_CONNECTION_TIMEOUT || '30000'),
            },
        };
    }
    static getJwtConfig() {
        return {
            secret: process.env.JWT_SECRET || 'your-secret-key',
            accessTokenExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
            refreshTokenExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
        };
    }
    static getRedisConfig() {
        return {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            password: process.env.REDIS_PASSWORD,
            db: parseInt(process.env.REDIS_DB || '0'),
        };
    }
}
exports.ConfigHelper = ConfigHelper;
//# sourceMappingURL=index.js.map