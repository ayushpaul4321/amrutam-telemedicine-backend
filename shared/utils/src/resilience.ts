import { EventEmitter } from 'events';
import { CircuitBreaker, CircuitBreakerRegistry, CircuitBreakerOptions } from './circuit-breaker';
import { RetryPolicy, RetryOptions, RetryConditions } from './retry';
import { GracefulShutdown, getGlobalShutdown, CommonShutdownHandlers } from './graceful-shutdown';
import { HealthChecker, getGlobalHealthChecker, CommonHealthChecks, HealthStatus } from './health-check';
import { Saga, SagaOrchestrator, createSaga, SagaContext } from './saga';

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

export class ResilienceManager extends EventEmitter {
  private circuitBreakerRegistry: CircuitBreakerRegistry;
  private healthChecker: HealthChecker;
  private gracefulShutdown: GracefulShutdown;
  private sagaOrchestrator: SagaOrchestrator;
  private serviceName: string;
  private config: ResilienceConfig;
  private isInitialized = false;

  constructor(options: ServiceResilienceOptions) {
    super();
    
    this.serviceName = options.serviceName;
    this.config = options.config;
    
    // Initialize components
    this.circuitBreakerRegistry = CircuitBreakerRegistry.getInstance();
    this.healthChecker = getGlobalHealthChecker();
    this.gracefulShutdown = getGlobalShutdown(options.config.gracefulShutdown);
    this.sagaOrchestrator = SagaOrchestrator.getInstance();

    // Setup dependencies if provided
    if (options.dependencies) {
      this.setupDependencies(options.dependencies);
    }
  }

  public async initialize(): Promise<void> {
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

  private setupCircuitBreakers(): void {
    const defaultOptions: CircuitBreakerOptions = {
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

  private setupHealthChecks(): void {
    // Register memory health check
    this.healthChecker.register(CommonHealthChecks.memory(90));
    
    // Register event loop health check
    this.healthChecker.register(CommonHealthChecks.eventLoop(100));

    // Listen to health check events
    this.healthChecker.on('checkFailed', (event) => {
      this.emit('healthCheckFailed', event);
    });

    this.healthChecker.on('systemHealthChecked', (result) => {
      if (result.status === HealthStatus.UNHEALTHY) {
        this.emit('systemUnhealthy', result);
      }
    });
  }

  private setupGracefulShutdown(): void {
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

  private setupDependencies(dependencies: any): void {
    // Setup database health check and shutdown handler
    if (dependencies.database) {
      this.healthChecker.register(CommonHealthChecks.database(dependencies.database));
      this.gracefulShutdown.register(CommonShutdownHandlers.database(dependencies.database));
    }

    // Setup Redis health check and shutdown handler
    if (dependencies.redis) {
      this.healthChecker.register(CommonHealthChecks.redis(dependencies.redis));
      this.gracefulShutdown.register(CommonShutdownHandlers.redis(dependencies.redis));
    }

    // Setup HTTP server shutdown handler
    if (dependencies.httpServer) {
      this.gracefulShutdown.register(CommonShutdownHandlers.httpServer(dependencies.httpServer));
    }

    // Setup event bus shutdown handler
    if (dependencies.eventBus) {
      this.gracefulShutdown.register(CommonShutdownHandlers.eventBus(dependencies.eventBus));
    }
  }

  // Circuit breaker methods
  public getCircuitBreaker(name: string): CircuitBreaker | undefined {
    return this.circuitBreakerRegistry.get(`${this.serviceName}-${name}`);
  }

  public async executeWithCircuitBreaker<T>(
    name: string, 
    operation: () => Promise<T>
  ): Promise<T> {
    const breaker = this.getCircuitBreaker(name);
    if (!breaker) {
      throw new Error(`Circuit breaker '${name}' not found for service '${this.serviceName}'`);
    }
    return breaker.execute(operation);
  }

  // Retry methods
  public async executeWithRetry<T>(
    operation: () => Promise<T>,
    options?: Partial<RetryOptions>
  ): Promise<T> {
    const retryPolicy = new RetryPolicy({
      maxAttempts: 3,
      baseDelay: 100,
      maxDelay: 5000,
      backoffMultiplier: 2,
      jitter: true,
      retryCondition: RetryConditions.any(
        RetryConditions.networkErrors,
        RetryConditions.serverErrors,
        RetryConditions.timeoutErrors
      ),
      ...options
    });

    return retryPolicy.execute(operation);
  }

  // Combined circuit breaker + retry
  public async executeWithResiliencePatterns<T>(
    circuitBreakerName: string,
    operation: () => Promise<T>,
    retryOptions?: Partial<RetryOptions>
  ): Promise<T> {
    return this.executeWithCircuitBreaker(circuitBreakerName, () =>
      this.executeWithRetry(operation, retryOptions)
    );
  }

  // Saga methods
  public createSaga<T extends SagaContext = SagaContext>(sagaId: string): Saga<T> {
    return createSaga<T>(`${this.serviceName}-${sagaId}`);
  }

  public async executeSaga<T extends SagaContext>(
    saga: Saga<T>,
    context: T
  ): Promise<any> {
    return this.sagaOrchestrator.executeSaga(saga, context);
  }

  // Health check methods
  public async runHealthCheck(): Promise<any> {
    return this.healthChecker.runAllChecks();
  }

  public getHealthStatus(): any {
    return this.healthChecker.getAllLastResults();
  }

  // Graceful shutdown methods
  public async shutdown(): Promise<void> {
    return this.gracefulShutdown.shutdown();
  }

  public isShutdownInProgress(): boolean {
    return this.gracefulShutdown.isShutdownInProgress();
  }

  // Metrics and monitoring
  public getCircuitBreakerStats(): Record<string, any> {
    return this.circuitBreakerRegistry.getAllStats();
  }

  public getServiceMetrics(): any {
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

// Factory function for creating resilience manager
export function createResilienceManager(options: ServiceResilienceOptions): ResilienceManager {
  return new ResilienceManager(options);
}

// Default configurations for different service types
export const DefaultResilienceConfigs = {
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
export const ResiliencePatterns = {
  // Database operation with full resilience
  databaseOperation: async <T>(
    resilienceManager: ResilienceManager,
    operation: () => Promise<T>
  ): Promise<T> => {
    return resilienceManager.executeWithResiliencePatterns(
      'database',
      operation,
      {
        retryCondition: RetryConditions.any(
          RetryConditions.databaseErrors,
          RetryConditions.networkErrors,
          RetryConditions.timeoutErrors
        )
      }
    );
  },

  // External API call with resilience
  externalApiCall: async <T>(
    resilienceManager: ResilienceManager,
    operation: () => Promise<T>
  ): Promise<T> => {
    return resilienceManager.executeWithResiliencePatterns(
      'external-api',
      operation,
      {
        retryCondition: RetryConditions.any(
          RetryConditions.serverErrors,
          RetryConditions.networkErrors,
          RetryConditions.timeoutErrors
        )
      }
    );
  },

  // Cache operation with resilience (more lenient)
  cacheOperation: async <T>(
    resilienceManager: ResilienceManager,
    operation: () => Promise<T>,
    fallback?: () => Promise<T>
  ): Promise<T> => {
    try {
      return await resilienceManager.executeWithCircuitBreaker('cache', operation);
    } catch (error) {
      if (fallback) {
        return fallback();
      }
      throw error;
    }
  }
};