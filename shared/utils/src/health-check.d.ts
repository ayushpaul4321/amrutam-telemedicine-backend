import { EventEmitter } from 'events';
export declare enum HealthStatus {
    HEALTHY = "HEALTHY",
    UNHEALTHY = "UNHEALTHY",
    DEGRADED = "DEGRADED",
    UNKNOWN = "UNKNOWN"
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
export declare class HealthChecker extends EventEmitter {
    private intervalMs;
    private checks;
    private lastResults;
    private startTime;
    private checkInterval?;
    constructor(intervalMs?: number);
    register(check: HealthCheck): void;
    unregister(name: string): boolean;
    runCheck(name: string): Promise<HealthCheckResult>;
    runAllChecks(): Promise<SystemHealthResult>;
    private calculateSystemStatus;
    private createTimeoutPromise;
    startPeriodicChecks(): void;
    stopPeriodicChecks(): void;
    getLastResult(name: string): HealthCheckResult | undefined;
    getAllLastResults(): Record<string, HealthCheckResult>;
    getRegisteredChecks(): string[];
}
export declare const CommonHealthChecks: {
    database: (db: {
        healthCheck: () => Promise<boolean>;
    }) => HealthCheck;
    redis: (redis: {
        ping: () => Promise<string>;
    }) => HealthCheck;
    memory: (thresholdPercent?: number) => HealthCheck;
    eventLoop: (thresholdMs?: number) => HealthCheck;
};
export declare function getGlobalHealthChecker(): HealthChecker;
//# sourceMappingURL=health-check.d.ts.map