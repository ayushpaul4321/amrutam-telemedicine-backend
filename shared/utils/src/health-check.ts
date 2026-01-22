import { EventEmitter } from 'events';

export enum HealthStatus {
  HEALTHY = 'HEALTHY',
  UNHEALTHY = 'UNHEALTHY',
  DEGRADED = 'DEGRADED',
  UNKNOWN = 'UNKNOWN'
}

export interface HealthCheckResult {
  status: HealthStatus;
  message?: string;
  details?: Record<string, any>;
  timestamp: Date;
  duration: number;
}

export interface HealthCheck {
  name: string;
  check: () => Promise<HealthCheckResult>;
  timeout?: number;
  critical?: boolean;
}

export interface SystemHealthResult {
  status: HealthStatus;
  checks: Record<string, HealthCheckResult>;
  timestamp: Date;
  uptime: number;
}

export class HealthChecker extends EventEmitter {
  private checks = new Map<string, HealthCheck>();
  private lastResults = new Map<string, HealthCheckResult>();
  private startTime = Date.now();
  private checkInterval?: NodeJS.Timeout;

  constructor(private intervalMs: number = 30000) {
    super();
  }

  public register(check: HealthCheck): void {
    this.checks.set(check.name, check);
  }

  public unregister(name: string): boolean {
    return this.checks.delete(name);
  }

  public async runCheck(name: string): Promise<HealthCheckResult> {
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
    } catch (error) {
      const result: HealthCheckResult = {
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

  public async runAllChecks(): Promise<SystemHealthResult> {
    const checkPromises = Array.from(this.checks.keys()).map(name => 
      this.runCheck(name).catch(error => ({
        status: HealthStatus.UNHEALTHY,
        message: `Check failed: ${error.message}`,
        timestamp: new Date(),
        duration: 0
      }))
    );

    const results = await Promise.all(checkPromises);
    const checksMap: Record<string, HealthCheckResult> = {};
    
    Array.from(this.checks.keys()).forEach((name, index) => {
      checksMap[name] = results[index];
    });

    const systemStatus = this.calculateSystemStatus(checksMap);
    const systemResult: SystemHealthResult = {
      status: systemStatus,
      checks: checksMap,
      timestamp: new Date(),
      uptime: Date.now() - this.startTime
    };

    this.emit('systemHealthChecked', systemResult);
    return systemResult;
  }

  private calculateSystemStatus(checks: Record<string, HealthCheckResult>): HealthStatus {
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

  private createTimeoutPromise(timeoutMs: number, checkName: string): Promise<HealthCheckResult> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Health check '${checkName}' timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    });
  }

  public startPeriodicChecks(): void {
    if (this.checkInterval) {
      return;
    }

    this.checkInterval = setInterval(async () => {
      try {
        await this.runAllChecks();
      } catch (error) {
        this.emit('periodicCheckError', error);
      }
    }, this.intervalMs);
  }

  public stopPeriodicChecks(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = undefined;
    }
  }

  public getLastResult(name: string): HealthCheckResult | undefined {
    return this.lastResults.get(name);
  }

  public getAllLastResults(): Record<string, HealthCheckResult> {
    const results: Record<string, HealthCheckResult> = {};
    for (const [name, result] of this.lastResults) {
      results[name] = result;
    }
    return results;
  }

  public getRegisteredChecks(): string[] {
    return Array.from(this.checks.keys());
  }
}

// Predefined health checks
export const CommonHealthChecks = {
  // Database connectivity check
  database: (db: { healthCheck: () => Promise<boolean> }): HealthCheck => ({
    name: 'database',
    critical: true,
    timeout: 5000,
    check: async (): Promise<HealthCheckResult> => {
      try {
        const isHealthy = await db.healthCheck();
        return {
          status: isHealthy ? HealthStatus.HEALTHY : HealthStatus.UNHEALTHY,
          message: isHealthy ? 'Database connection is healthy' : 'Database connection failed',
          timestamp: new Date(),
          duration: 0
        };
      } catch (error) {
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
  redis: (redis: { ping: () => Promise<string> }): HealthCheck => ({
    name: 'redis',
    critical: false,
    timeout: 3000,
    check: async (): Promise<HealthCheckResult> => {
      try {
        await redis.ping();
        return {
          status: HealthStatus.HEALTHY,
          message: 'Redis connection is healthy',
          timestamp: new Date(),
          duration: 0
        };
      } catch (error) {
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
  memory: (thresholdPercent: number = 90): HealthCheck => ({
    name: 'memory',
    critical: false,
    timeout: 1000,
    check: async (): Promise<HealthCheckResult> => {
      const memUsage = process.memoryUsage();
      const totalMem = memUsage.heapTotal;
      const usedMem = memUsage.heapUsed;
      const usagePercent = (usedMem / totalMem) * 100;

      let status = HealthStatus.HEALTHY;
      let message = `Memory usage: ${usagePercent.toFixed(2)}%`;

      if (usagePercent > thresholdPercent) {
        status = HealthStatus.UNHEALTHY;
        message = `High memory usage: ${usagePercent.toFixed(2)}%`;
      } else if (usagePercent > thresholdPercent * 0.8) {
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
  eventLoop: (thresholdMs: number = 100): HealthCheck => ({
    name: 'eventLoop',
    critical: false,
    timeout: 2000,
    check: async (): Promise<HealthCheckResult> => {
      return new Promise((resolve) => {
        const start = process.hrtime.bigint();
        setImmediate(() => {
          const lag = Number(process.hrtime.bigint() - start) / 1000000; // Convert to ms
          
          let status = HealthStatus.HEALTHY;
          let message = `Event loop lag: ${lag.toFixed(2)}ms`;

          if (lag > thresholdMs) {
            status = HealthStatus.UNHEALTHY;
            message = `High event loop lag: ${lag.toFixed(2)}ms`;
          } else if (lag > thresholdMs * 0.7) {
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
let globalHealthChecker: HealthChecker;

export function getGlobalHealthChecker(): HealthChecker {
  if (!globalHealthChecker) {
    globalHealthChecker = new HealthChecker();
  }
  return globalHealthChecker;
}