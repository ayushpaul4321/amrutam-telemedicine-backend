"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommonShutdownHandlers = exports.GracefulShutdown = void 0;
exports.getGlobalShutdown = getGlobalShutdown;
exports.resetGlobalShutdown = resetGlobalShutdown;
const events_1 = require("events");
class GracefulShutdown extends events_1.EventEmitter {
    constructor(options = {}) {
        super();
        this.handlers = [];
        this.isShuttingDown = false;
        this.options = {
            timeout: 30000, // 30 seconds default
            signals: ['SIGTERM', 'SIGINT'],
            ...options
        };
        this.setupSignalHandlers();
    }
    setupSignalHandlers() {
        this.options.signals.forEach(signal => {
            process.on(signal, () => {
                this.log(`Received ${signal}, starting graceful shutdown...`);
                this.shutdown().catch(error => {
                    this.log(`Shutdown error: ${error.message}`);
                    process.exit(1);
                });
            });
        });
        // Handle uncaught exceptions
        process.on('uncaughtException', (error) => {
            this.log(`Uncaught exception: ${error.message}`);
            this.shutdown().then(() => process.exit(1));
        });
        // Handle unhandled promise rejections
        process.on('unhandledRejection', (reason) => {
            this.log(`Unhandled rejection: ${reason}`);
            this.shutdown().then(() => process.exit(1));
        });
    }
    register(handler) {
        if (this.isShuttingDown) {
            throw new Error('Cannot register shutdown handler during shutdown');
        }
        this.handlers.push({
            priority: 100, // Default priority
            timeout: 10000, // Default timeout
            ...handler
        });
        // Sort handlers by priority (lower numbers first)
        this.handlers.sort((a, b) => (a.priority || 100) - (b.priority || 100));
    }
    async shutdown() {
        if (this.isShuttingDown) {
            return this.shutdownPromise;
        }
        this.isShuttingDown = true;
        this.emit('shutdownStarted');
        this.shutdownPromise = this.executeShutdown();
        return this.shutdownPromise;
    }
    async executeShutdown() {
        const startTime = Date.now();
        this.log('Starting graceful shutdown...');
        // Create a timeout for the entire shutdown process
        const shutdownTimeout = setTimeout(() => {
            this.log(`Shutdown timeout reached (${this.options.timeout}ms), forcing exit`);
            process.exit(1);
        }, this.options.timeout);
        try {
            // Execute shutdown handlers in priority order
            for (const handler of this.handlers) {
                const handlerStartTime = Date.now();
                this.log(`Executing shutdown handler: ${handler.name}`);
                try {
                    // Create timeout for individual handler
                    const handlerTimeout = handler.timeout || 10000;
                    await Promise.race([
                        handler.handler(),
                        this.createTimeoutPromise(handlerTimeout, handler.name)
                    ]);
                    const duration = Date.now() - handlerStartTime;
                    this.log(`Shutdown handler '${handler.name}' completed in ${duration}ms`);
                    this.emit('handlerCompleted', { name: handler.name, duration });
                }
                catch (error) {
                    const duration = Date.now() - handlerStartTime;
                    this.log(`Shutdown handler '${handler.name}' failed after ${duration}ms: ${error instanceof Error ? error.message : 'Unknown error'}`);
                    this.emit('handlerFailed', { name: handler.name, error, duration });
                    // Continue with other handlers even if one fails
                }
            }
            clearTimeout(shutdownTimeout);
            const totalDuration = Date.now() - startTime;
            this.log(`Graceful shutdown completed in ${totalDuration}ms`);
            this.emit('shutdownCompleted', { duration: totalDuration });
            // Don't exit in test environment
            if (process.env.NODE_ENV !== 'test') {
                process.exit(0);
            }
        }
        catch (error) {
            clearTimeout(shutdownTimeout);
            this.log(`Shutdown failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
            this.emit('shutdownFailed', { error });
            // Don't exit in test environment
            if (process.env.NODE_ENV !== 'test') {
                process.exit(1);
            }
        }
    }
    createTimeoutPromise(timeoutMs, handlerName) {
        return new Promise((_, reject) => {
            setTimeout(() => {
                reject(new Error(`Shutdown handler '${handlerName}' timed out after ${timeoutMs}ms`));
            }, timeoutMs);
        });
    }
    log(message) {
        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] ${message}`;
        if (this.options.logger) {
            this.options.logger(logMessage);
        }
        else {
            console.log(logMessage);
        }
    }
    isShutdownInProgress() {
        return this.isShuttingDown;
    }
    getRegisteredHandlers() {
        return this.handlers.map(h => h.name);
    }
    // For testing purposes only
    reset() {
        if (process.env.NODE_ENV === 'test') {
            this.isShuttingDown = false;
            this.shutdownPromise = undefined;
            this.handlers = [];
            this.removeAllListeners();
        }
    }
}
exports.GracefulShutdown = GracefulShutdown;
// Global graceful shutdown instance
let globalShutdown;
function getGlobalShutdown(options) {
    if (!globalShutdown) {
        globalShutdown = new GracefulShutdown(options);
    }
    return globalShutdown;
}
function resetGlobalShutdown() {
    if (process.env.NODE_ENV === 'test' && globalShutdown) {
        globalShutdown.reset();
        globalShutdown = undefined;
    }
}
// Common shutdown handlers
exports.CommonShutdownHandlers = {
    // Database connection shutdown
    database: (db) => ({
        name: 'database',
        priority: 10, // High priority - close database connections early
        timeout: 5000,
        handler: async () => {
            await db.close();
        }
    }),
    // HTTP server shutdown
    httpServer: (server) => ({
        name: 'httpServer',
        priority: 5, // Very high priority - stop accepting new connections first
        timeout: 10000,
        handler: async () => {
            return new Promise((resolve, reject) => {
                server.close((err) => {
                    if (err)
                        reject(err);
                    else
                        resolve();
                });
            });
        }
    }),
    // Redis connection shutdown
    redis: (redis) => ({
        name: 'redis',
        priority: 15,
        timeout: 3000,
        handler: async () => {
            await redis.quit();
        }
    }),
    // Event bus shutdown
    eventBus: (eventBus) => ({
        name: 'eventBus',
        priority: 20,
        timeout: 5000,
        handler: async () => {
            await eventBus.close();
        }
    }),
    // Health checker shutdown
    healthChecker: (healthChecker) => ({
        name: 'healthChecker',
        priority: 25,
        timeout: 1000,
        handler: async () => {
            healthChecker.stopPeriodicChecks();
        }
    }),
    // Generic cleanup handler
    cleanup: (name, cleanupFn, priority = 50) => ({
        name,
        priority,
        timeout: 5000,
        handler: cleanupFn
    })
};
//# sourceMappingURL=graceful-shutdown.js.map