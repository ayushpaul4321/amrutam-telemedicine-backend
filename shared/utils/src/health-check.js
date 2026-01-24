"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommonHealthChecks = exports.HealthChecker = exports.HealthStatus = void 0;
exports.getGlobalHealthChecker = getGlobalHealthChecker;
const events_1 = require("events");
var HealthStatus;
(function (HealthStatus) {
    HealthStatus["HEALTHY"] = "HEALTHY";
    HealthStatus["UNHEALTHY"] = "UNHEALTHY";
    HealthStatus["DEGRADED"] = "DEGRADED";
    HealthStatus["UNKNOWN"] = "UNKNOWN";
})(HealthStatus || (exports.HealthStatus = HealthStatus = {}));
class HealthChecker extends events_1.EventEmitter {
    constructor(intervalMs = 30000) {
        super();
        this.intervalMs = intervalMs;
        this.checks = new Map();
        this.lastResults = new Map();
        this.startTime = Date.now();
    }
    register(check) {
        this.checks.set(check.name, check);
    }
    unregister(name) {
        return this.checks.delete(name);
    }
    async runCheck(name) {
        const check = this.checks.get(name);
        if (!check) {
            throw new Error(`Health check '${name}' not found`);
        }
        const startTime = Date.now();
        const timeout = check.timeout || 5000;
        try {
            const result = await Promise.race([
                check.check(),
                this.createTimeoutPromise(timeout, name)
            ]);
            result.duration = Date.now() - startTime;
            result.timestamp = new Date();
            this.lastResults.set(name, result);
            this.emit('checkCompleted', { name, result });
            return result;
        }
        catch (error) {
            const result = {
                status: HealthStatus.UNHEALTHY,
                message: error instanceof Error ? error.message : 'Unknown error',
                timestamp: new Date(),
                duration: Date.now() - startTime
            };
            this.lastResults.set(name, result);
            this.emit('checkFailed', { name, result, error });
            return result;
        }
    }
    async runAllChecks() {
        const checkPromises = Array.from(this.checks.keys()).map(name => this.runCheck(name).catch(error => ({
            status: HealthStatus.UNHEALTHY,
            message: `Check failed: ${error.message}`,
            timestamp: new Date(),
            duration: 0
        })));
        const results = await Promise.all(checkPromises);
        const checksMap = {};
        Array.from(this.checks.keys()).forEach((name, index) => {
            checksMap[name] = results[index];
        });
        const systemStatus = this.calculateSystemStatus(checksMap);
        const systemResult = {
            status: systemStatus,
            checks: checksMap,
            timestamp: new Date(),
            uptime: Date.now() - this.startTime
        };
        this.emit('systemHealthChecked', systemResult);
        return systemResult;
    }
    calculateSystemStatus(checks) {
        const checkEntries = Object.entries(checks);
        if (checkEntries.length === 0) {
            return HealthStatus.UNKNOWN;
        }
        const criticalChecks = Array.from(this.checks.values())
            .filter(check => check.critical)
            .map(check => check.name);
        const criticalFailures = checkEntries
            .filter(([name]) => criticalChecks.includes(name))
            .filter(([, result]) => result.status === HealthStatus.UNHEALTHY);
        if (criticalFailures.length > 0) {
            return HealthStatus.UNHEALTHY;
        }
        const unhealthyCount = checkEntries
            .filter(([, result]) => result.status === HealthStatus.UNHEALTHY).length;
        const degradedCount = checkEntries
            .filter(([, result]) => result.status === HealthStatus.DEGRADED).length;
        if (unhealthyCount > 0 || degradedCount > 0) {
            return HealthStatus.DEGRADED;
        }
        return HealthStatus.HEALTHY;
    }
    createTimeoutPromise(timeoutMs, checkName) {
        return new Promise((_, reject) => {
            setTimeout(() => {
                reject(new Error(`Health check '${checkName}' timed out after ${timeoutMs}ms`));
            }, timeoutMs);
        });
    }
    startPeriodicChecks() {
        if (this.checkInterval) {
            return;
        }
        this.checkInterval = setInterval(async () => {
            try {
                await this.runAllChecks();
            }
            catch (error) {
                this.emit('periodicCheckError', error);
            }
        }, this.intervalMs);
    }
    stopPeriodicChecks() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = undefined;
        }
    }
    getLastResult(name) {
        return this.lastResults.get(name);
    }
    getAllLastResults() {
        const results = {};
        for (const [name, result] of this.lastResults) {
            results[name] = result;
        }
        return results;
    }
    getRegisteredChecks() {
        return Array.from(this.checks.keys());
    }
}
exports.HealthChecker = HealthChecker;
// Predefined health checks
exports.CommonHealthChecks = {
    // Database connectivity check
    database: (db) => ({
        name: 'database',
        critical: true,
        timeout: 5000,
        check: async () => {
            try {
                const isHealthy = await db.healthCheck();
                return {
                    status: isHealthy ? HealthStatus.HEALTHY : HealthStatus.UNHEALTHY,
                    message: isHealthy ? 'Database connection is healthy' : 'Database connection failed',
                    timestamp: new Date(),
                    duration: 0
                };
            }
            catch (error) {
                return {
                    status: HealthStatus.UNHEALTHY,
                    message: `Database check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    timestamp: new Date(),
                    duration: 0
                };
            }
        }
    }),
    // Redis connectivity check
    redis: (redis) => ({
        name: 'redis',
        critical: false,
        timeout: 3000,
        check: async () => {
            try {
                await redis.ping();
                return {
                    status: HealthStatus.HEALTHY,
                    message: 'Redis connection is healthy',
                    timestamp: new Date(),
                    duration: 0
                };
            }
            catch (error) {
                return {
                    status: HealthStatus.DEGRADED,
                    message: `Redis check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    timestamp: new Date(),
                    duration: 0
                };
            }
        }
    }),
    // Memory usage check
    memory: (thresholdPercent = 90) => ({
        name: 'memory',
        critical: false,
        timeout: 1000,
        check: async () => {
            const memUsage = process.memoryUsage();
            const totalMem = memUsage.heapTotal;
            const usedMem = memUsage.heapUsed;
            const usagePercent = (usedMem / totalMem) * 100;
            let status = HealthStatus.HEALTHY;
            let message = `Memory usage: ${usagePercent.toFixed(2)}%`;
            if (usagePercent > thresholdPercent) {
                status = HealthStatus.UNHEALTHY;
                message = `High memory usage: ${usagePercent.toFixed(2)}%`;
            }
            else if (usagePercent > thresholdPercent * 0.8) {
                status = HealthStatus.DEGRADED;
                message = `Elevated memory usage: ${usagePercent.toFixed(2)}%`;
            }
            return {
                status,
                message,
                details: {
                    heapUsed: memUsage.heapUsed,
                    heapTotal: memUsage.heapTotal,
                    external: memUsage.external,
                    rss: memUsage.rss,
                    usagePercent
                },
                timestamp: new Date(),
                duration: 0
            };
        }
    }),
    // Event loop lag check
    eventLoop: (thresholdMs = 100) => ({
        name: 'eventLoop',
        critical: false,
        timeout: 2000,
        check: async () => {
            return new Promise((resolve) => {
                const start = process.hrtime.bigint();
                setImmediate(() => {
                    const lag = Number(process.hrtime.bigint() - start) / 1000000; // Convert to ms
                    let status = HealthStatus.HEALTHY;
                    let message = `Event loop lag: ${lag.toFixed(2)}ms`;
                    if (lag > thresholdMs) {
                        status = HealthStatus.UNHEALTHY;
                        message = `High event loop lag: ${lag.toFixed(2)}ms`;
                    }
                    else if (lag > thresholdMs * 0.7) {
                        status = HealthStatus.DEGRADED;
                        message = `Elevated event loop lag: ${lag.toFixed(2)}ms`;
                    }
                    resolve({
                        status,
                        message,
                        details: { lagMs: lag },
                        timestamp: new Date(),
                        duration: 0
                    });
                });
            });
        }
    })
};
// Global health checker instance
let globalHealthChecker;
function getGlobalHealthChecker() {
    if (!globalHealthChecker) {
        globalHealthChecker = new HealthChecker();
    }
    return globalHealthChecker;
}
//# sourceMappingURL=health-check.js.map