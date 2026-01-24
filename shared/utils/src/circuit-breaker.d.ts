import { EventEmitter } from 'events';
export declare enum CircuitBreakerState {
    CLOSED = "CLOSED",
    OPEN = "OPEN",
    HALF_OPEN = "HALF_OPEN"
}
export interface CircuitBreakerOptions {
    failureThreshold: number;
    resetTimeout: number;
    monitoringPeriod: number;
    successThreshold: number;
    name?: string;
}
export interface CircuitBreakerStats {
    state: CircuitBreakerState;
    failures: number;
    successes: number;
    requests: number;
    lastFailureTime?: Date;
    nextAttempt?: Date;
}
export declare class CircuitBreakerError extends Error {
    circuitBreakerName?: string | undefined;
    constructor(message: string, circuitBreakerName?: string | undefined);
}
export declare class CircuitBreaker extends EventEmitter {
    private options;
    private state;
    private failures;
    private successes;
    private requests;
    private lastFailureTime?;
    private nextAttempt?;
    private resetTimer?;
    constructor(options: CircuitBreakerOptions);
    private validateOptions;
    execute<T>(operation: () => Promise<T>): Promise<T>;
    private onSuccess;
    private onFailure;
    private trip;
    private reset;
    getStats(): CircuitBreakerStats;
    forceOpen(): void;
    forceClose(): void;
    isOpen(): boolean;
    isClosed(): boolean;
    isHalfOpen(): boolean;
}
export declare class CircuitBreakerRegistry {
    private static instance;
    private breakers;
    static getInstance(): CircuitBreakerRegistry;
    register(name: string, options: CircuitBreakerOptions): CircuitBreaker;
    get(name: string): CircuitBreaker | undefined;
    getOrCreate(name: string, options: CircuitBreakerOptions): CircuitBreaker;
    getAllStats(): Record<string, CircuitBreakerStats>;
    remove(name: string): boolean;
    clear(): void;
}
//# sourceMappingURL=circuit-breaker.d.ts.map