import { EventEmitter } from 'events';
import { CircuitBreaker, CircuitBreakerOptions } from './circuit-breaker';
import { RetryOptions } from './retry';
import { Saga, SagaContext } from './saga';
export interface ResilienceConfig {
    circuitBreaker?: {
        enabled: boolean;
        options?: Partial<CircuitBreakerOptions>;
    };
    retry?: {
        enabled: boolean;
        options?: Partial<RetryOptions>;
    };
    healthCheck?: {
        enabled: boolean;
        intervalMs?: number;
    };
    gracefulShutdown?: {
        enabled: boolean;
        timeout?: number;
        signals?: string[];
    };
}
export interface ServiceResilienceOptions {
    serviceName: string;
    config: ResilienceConfig;
    dependencies?: {
        database?: any;
        redis?: any;
        httpServer?: any;
        eventBus?: any;
    };
}
export declare class ResilienceManager extends EventEmitter {
    private circuitBreakerRegistry;
    private healthChecker;
    private gracefulShutdown;
    private sagaOrchestrator;
    private serviceName;
    private config;
    private isInitialized;
    constructor(options: ServiceResilienceOptions);
    initialize(): Promise<void>;
    private setupCircuitBreakers;
    private setupHealthChecks;
    private setupGracefulShutdown;
    private setupDependencies;
    getCircuitBreaker(name: string): CircuitBreaker | undefined;
    executeWithCircuitBreaker<T>(name: string, operation: () => Promise<T>): Promise<T>;
    executeWithRetry<T>(operation: () => Promise<T>, options?: Partial<RetryOptions>): Promise<T>;
    executeWithResiliencePatterns<T>(circuitBreakerName: string, operation: () => Promise<T>, retryOptions?: Partial<RetryOptions>): Promise<T>;
    createSaga<T extends SagaContext = SagaContext>(sagaId: string): Saga<T>;
    executeSaga<T extends SagaContext>(saga: Saga<T>, context: T): Promise<any>;
    runHealthCheck(): Promise<any>;
    getHealthStatus(): any;
    shutdown(): Promise<void>;
    isShutdownInProgress(): boolean;
    getCircuitBreakerStats(): Record<string, any>;
    getServiceMetrics(): any;
}
export declare function createResilienceManager(options: ServiceResilienceOptions): ResilienceManager;
export declare const DefaultResilienceConfigs: {
    apiService: {
        circuitBreaker: {
            enabled: boolean;
            options: {
                failureThreshold: number;
                resetTimeout: number;
                successThreshold: number;
            };
        };
        retry: {
            enabled: boolean;
            options: {
                maxAttempts: number;
                baseDelay: number;
                maxDelay: number;
                backoffMultiplier: number;
                jitter: boolean;
            };
        };
        healthCheck: {
            enabled: boolean;
            intervalMs: number;
        };
        gracefulShutdown: {
            enabled: boolean;
            timeout: number;
            signals: string[];
        };
    };
    workerService: {
        circuitBreaker: {
            enabled: boolean;
            options: {
                failureThreshold: number;
                resetTimeout: number;
                successThreshold: number;
            };
        };
        retry: {
            enabled: boolean;
            options: {
                maxAttempts: number;
                baseDelay: number;
                maxDelay: number;
                backoffMultiplier: number;
                jitter: boolean;
            };
        };
        healthCheck: {
            enabled: boolean;
            intervalMs: number;
        };
        gracefulShutdown: {
            enabled: boolean;
            timeout: number;
            signals: string[];
        };
    };
    criticalService: {
        circuitBreaker: {
            enabled: boolean;
            options: {
                failureThreshold: number;
                resetTimeout: number;
                successThreshold: number;
            };
        };
        retry: {
            enabled: boolean;
            options: {
                maxAttempts: number;
                baseDelay: number;
                maxDelay: number;
                backoffMultiplier: number;
                jitter: boolean;
            };
        };
        healthCheck: {
            enabled: boolean;
            intervalMs: number;
        };
        gracefulShutdown: {
            enabled: boolean;
            timeout: number;
            signals: string[];
        };
    };
};
export declare const ResiliencePatterns: {
    databaseOperation: <T>(resilienceManager: ResilienceManager, operation: () => Promise<T>) => Promise<T>;
    externalApiCall: <T>(resilienceManager: ResilienceManager, operation: () => Promise<T>) => Promise<T>;
    cacheOperation: <T>(resilienceManager: ResilienceManager, operation: () => Promise<T>, fallback?: () => Promise<T>) => Promise<T>;
};
//# sourceMappingURL=resilience.d.ts.map