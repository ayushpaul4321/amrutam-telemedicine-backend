"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResiliencePatterns = exports.DefaultResilienceConfigs = exports.ResilienceManager = void 0;
exports.createResilienceManager = createResilienceManager;
const events_1 = require("events");
const circuit_breaker_1 = require("./circuit-breaker");
const retry_1 = require("./retry");
const graceful_shutdown_1 = require("./graceful-shutdown");
const health_check_1 = require("./health-check");
const saga_1 = require("./saga");
class ResilienceManager extends events_1.EventEmitter {
    constructor(options) {
        super();
        this.isInitialized = false;
        this.serviceName = options.serviceName;
        this.config = options.config;
        // Initialize components
        this.circuitBreakerRegistry = circuit_breaker_1.CircuitBreakerRegistry.getInstance();
        this.healthChecker = (0, health_check_1.getGlobalHealthChecker)();
        this.gracefulShutdown = (0, graceful_shutdown_1.getGlobalShutdown)(options.config.gracefulShutdown);
        this.sagaOrchestrator = saga_1.SagaOrchestrator.getInstance();
        // Setup dependencies if provided
        if (options.dependencies) {
            this.setupDependencies(options.dependencies);
        }
    }
    async initialize() {
        if (this.isInitialized) {
            return;
        }
        // Initialize circuit breakers
        if (this.config.circuitBreaker?.enabled) {
            this.setupCircuitBreakers();
        }
        // Initialize health checks
        if (this.config.healthCheck?.enabled) {
            this.setupHealthChecks();
            this.healthChecker.startPeriodicChecks();
        }
        // Setup graceful shutdown
        if (this.config.gracefulShutdown?.enabled) {
            this.setupGracefulShutdown();
        }
        this.isInitialized = true;
        this.emit('initialized', { serviceName: this.serviceName });
    }
    setupCircuitBreakers() {
        const defaultOptions = {
            failureThreshold: 5,
            resetTimeout: 30000,
            monitoringPeriod: 60000,
            successThreshold: 3,
            ...this.config.circuitBreaker?.options
        };
        // Register common circuit breakers
        this.circuitBreakerRegistry.register(`${this.serviceName}-database`, {
            ...defaultOptions,
            name: `${this.serviceName}-database`
        });
        this.circuitBreakerRegistry.register(`${this.serviceName}-external-api`, {
            ...defaultOptions,
            name: `${this.serviceName}-external-api`
        });
        this.circuitBreakerRegistry.register(`${this.serviceName}-cache`, {
            ...defaultOptions,
            failureThreshold: 3, // More lenient for cache
            name: `${this.serviceName}-cache`
        });
    }
    setupHealthChecks() {
        // Register memory health check
        this.healthChecker.register(health_check_1.CommonHealthChecks.memory(90));
        // Register event loop health check
        this.healthChecker.register(health_check_1.CommonHealthChecks.eventLoop(100));
        // Listen to health check events
        this.healthChecker.on('checkFailed', (event) => {
            this.emit('healthCheckFailed', event);
        });
        this.healthChecker.on('systemHealthChecked', (result) => {
            if (result.status === health_check_1.HealthStatus.UNHEALTHY) {
                this.emit('systemUnhealthy', result);
            }
        });
    }
    setupGracefulShutdown() {
        // Register common shutdown handlers
        this.gracefulShutdown.register({
            name: `${this.serviceName}-cleanup`,
            priority: 100,
            timeout: 5000,
            handler: async () => {
                // Stop health checks
                if (this.config.healthCheck?.enabled) {
                    this.healthChecker.stopPeriodicChecks();
                }
                // Clear circuit breaker registry
                this.circuitBreakerRegistry.clear();
                this.emit('shutdownCompleted', { serviceName: this.serviceName });
            }
        });
        // Listen to shutdown events
        this.gracefulShutdown.on('shutdownStarted', () => {
            this.emit('shutdownStarted', { serviceName: this.serviceName });
        });
    }
    setupDependencies(dependencies) {
        // Setup database health check and shutdown handler
        if (dependencies.database) {
            this.healthChecker.register(health_check_1.CommonHealthChecks.database(dependencies.database));
            this.gracefulShutdown.register(graceful_shutdown_1.CommonShutdownHandlers.database(dependencies.database));
        }
        // Setup Redis health check and shutdown handler
        if (dependencies.redis) {
            this.healthChecker.register(health_check_1.CommonHealthChecks.redis(dependencies.redis));
            this.gracefulShutdown.register(graceful_shutdown_1.CommonShutdownHandlers.redis(dependencies.redis));
        }
        // Setup HTTP server shutdown handler
        if (dependencies.httpServer) {
            this.gracefulShutdown.register(graceful_shutdown_1.CommonShutdownHandlers.httpServer(dependencies.httpServer));
        }
        // Setup event bus shutdown handler
        if (dependencies.eventBus) {
            this.gracefulShutdown.register(graceful_shutdown_1.CommonShutdownHandlers.eventBus(dependencies.eventBus));
        }
    }
    // Circuit breaker methods
    getCircuitBreaker(name) {
        return this.circuitBreakerRegistry.get(`${this.serviceName}-${name}`);
    }
    async executeWithCircuitBreaker(name, operation) {
        const breaker = this.getCircuitBreaker(name);
        if (!breaker) {
            throw new Error(`Circuit breaker '${name}' not found for service '${this.serviceName}'`);
        }
        return breaker.execute(operation);
    }
    // Retry methods
    async executeWithRetry(operation, options) {
        const retryPolicy = new retry_1.RetryPolicy({
            maxAttempts: 3,
            baseDelay: 100,
            maxDelay: 5000,
            backoffMultiplier: 2,
            jitter: true,
            retryCondition: retry_1.RetryConditions.any(retry_1.RetryConditions.networkErrors, retry_1.RetryConditions.serverErrors, retry_1.RetryConditions.timeoutErrors),
            ...options
        });
        return retryPolicy.execute(operation);
    }
    // Combined circuit breaker + retry
    async executeWithResiliencePatterns(circuitBreakerName, operation, retryOptions) {
        return this.executeWithCircuitBreaker(circuitBreakerName, () => this.executeWithRetry(operation, retryOptions));
    }
    // Saga methods
    createSaga(sagaId) {
        return (0, saga_1.createSaga)(`${this.serviceName}-${sagaId}`);
    }
    async executeSaga(saga, context) {
        return this.sagaOrchestrator.executeSaga(saga, context);
    }
    // Health check methods
    async runHealthCheck() {
        return this.healthChecker.runAllChecks();
    }
    getHealthStatus() {
        return this.healthChecker.getAllLastResults();
    }
    // Graceful shutdown methods
    async shutdown() {
        return this.gracefulShutdown.shutdown();
    }
    isShutdownInProgress() {
        return this.gracefulShutdown.isShutdownInProgress();
    }
    // Metrics and monitoring
    getCircuitBreakerStats() {
        return this.circuitBreakerRegistry.getAllStats();
    }
    getServiceMetrics() {
        return {
            serviceName: this.serviceName,
            circuitBreakers: this.getCircuitBreakerStats(),
            health: this.getHealthStatus(),
            shutdown: {
                inProgress: this.isShutdownInProgress(),
                handlers: this.gracefulShutdown.getRegisteredHandlers()
            }
        };
    }
}
exports.ResilienceManager = ResilienceManager;
// Factory function for creating resilience manager
function createResilienceManager(options) {
    return new ResilienceManager(options);
}
// Default configurations for different service types
exports.DefaultResilienceConfigs = {
    // Configuration for API services
    apiService: {
        circuitBreaker: {
            enabled: true,
            options: {
                failureThreshold: 5,
                resetTimeout: 30000,
                successThreshold: 3
            }
        },
        retry: {
            enabled: true,
            options: {
                maxAttempts: 3,
                baseDelay: 100,
                maxDelay: 5000,
                backoffMultiplier: 2,
                jitter: true
            }
        },
        healthCheck: {
            enabled: true,
            intervalMs: 30000
        },
        gracefulShutdown: {
            enabled: true,
            timeout: 30000,
            signals: ['SIGTERM', 'SIGINT']
        }
    },
    // Configuration for worker services
    workerService: {
        circuitBreaker: {
            enabled: true,
            options: {
                failureThreshold: 10, // More lenient for workers
                resetTimeout: 60000,
                successThreshold: 5
            }
        },
        retry: {
            enabled: true,
            options: {
                maxAttempts: 5, // More retries for workers
                baseDelay: 200,
                maxDelay: 10000,
                backoffMultiplier: 2,
                jitter: true
            }
        },
        healthCheck: {
            enabled: true,
            intervalMs: 60000 // Less frequent for workers
        },
        gracefulShutdown: {
            enabled: true,
            timeout: 60000, // More time for workers to finish
            signals: ['SIGTERM', 'SIGINT']
        }
    },
    // Configuration for critical services
    criticalService: {
        circuitBreaker: {
            enabled: true,
            options: {
                failureThreshold: 3, // More sensitive
                resetTimeout: 15000,
                successThreshold: 2
            }
        },
        retry: {
            enabled: true,
            options: {
                maxAttempts: 5,
                baseDelay: 50,
                maxDelay: 2000,
                backoffMultiplier: 1.5,
                jitter: true
            }
        },
        healthCheck: {
            enabled: true,
            intervalMs: 15000 // More frequent
        },
        gracefulShutdown: {
            enabled: true,
            timeout: 20000,
            signals: ['SIGTERM', 'SIGINT']
        }
    }
};
// Utility functions for common resilience patterns
exports.ResiliencePatterns = {
    // Database operation with full resilience
    databaseOperation: async (resilienceManager, operation) => {
        return resilienceManager.executeWithResiliencePatterns('database', operation, {
            retryCondition: retry_1.RetryConditions.any(retry_1.RetryConditions.databaseErrors, retry_1.RetryConditions.networkErrors, retry_1.RetryConditions.timeoutErrors)
        });
    },
    // External API call with resilience
    externalApiCall: async (resilienceManager, operation) => {
        return resilienceManager.executeWithResiliencePatterns('external-api', operation, {
            retryCondition: retry_1.RetryConditions.any(retry_1.RetryConditions.serverErrors, retry_1.RetryConditions.networkErrors, retry_1.RetryConditions.timeoutErrors)
        });
    },
    // Cache operation with resilience (more lenient)
    cacheOperation: async (resilienceManager, operation, fallback) => {
        try {
            return await resilienceManager.executeWithCircuitBreaker('cache', operation);
        }
        catch (error) {
            if (fallback) {
                return fallback();
            }
            throw error;
        }
    }
};
//# sourceMappingURL=resilience.js.map