import { 
  createResilienceManager, 
  DefaultResilienceConfigs,
  ResiliencePatterns 
} from '../resilience';
import { CircuitBreakerState } from '../circuit-breaker';
import { resetGlobalShutdown } from '../graceful-shutdown';

describe('Resilience Manager', () => {
  let resilienceManager: any;

  beforeEach(async () => {
    // Reset global shutdown state for clean test environment
    resetGlobalShutdown();
    
    resilienceManager = createResilienceManager({
      serviceName: 'test-service',
      config: DefaultResilienceConfigs.apiService
    });
    await resilienceManager.initialize();
  });

  afterEach(async () => {
    if (resilienceManager && !resilienceManager.isShutdownInProgress()) {
      await resilienceManager.shutdown();
    }
  });

  describe('Circuit Breaker', () => {
    it('should create circuit breakers for service', () => {
      const circuitBreaker = resilienceManager.getCircuitBreaker('database');
      expect(circuitBreaker).toBeDefined();
      expect(circuitBreaker.isClosed()).toBe(true);
    });

    it('should execute operations with circuit breaker', async () => {
      const mockOperation = jest.fn().mockResolvedValue('success');
      
      const result = await resilienceManager.executeWithCircuitBreaker(
        'database',
        mockOperation
      );

      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalledTimes(1);
    });

    it('should open circuit breaker after failures', async () => {
      const mockOperation = jest.fn().mockRejectedValue(new Error('Database error'));
      const circuitBreaker = resilienceManager.getCircuitBreaker('database');

      // Trigger failures to open circuit breaker
      for (let i = 0; i < 5; i++) {
        try {
          await resilienceManager.executeWithCircuitBreaker('database', mockOperation);
        } catch (error) {
          // Expected to fail
        }
      }

      expect(circuitBreaker.isOpen()).toBe(true);
    });
  });

  describe('Retry Logic', () => {
    it('should retry failed operations', async () => {
      const mockOperation = jest.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue('success');

      const result = await resilienceManager.executeWithRetry(mockOperation, {
        maxAttempts: 3,
        baseDelay: 10
      });

      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalledTimes(3);
    });

    it('should fail after max attempts', async () => {
      const mockOperation = jest.fn().mockRejectedValue(new Error('Persistent error'));

      await expect(
        resilienceManager.executeWithRetry(mockOperation, {
          maxAttempts: 2,
          baseDelay: 10
        })
      ).rejects.toThrow('Operation failed after 2 attempts');

      expect(mockOperation).toHaveBeenCalledTimes(2);
    });
  });

  describe('Combined Patterns', () => {
    it('should execute with both circuit breaker and retry', async () => {
      const mockOperation = jest.fn()
        .mockRejectedValueOnce(new Error('Temporary error'))
        .mockResolvedValue('success');

      const result = await resilienceManager.executeWithResiliencePatterns(
        'database',
        mockOperation,
        { maxAttempts: 2, baseDelay: 10 }
      );

      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalledTimes(2);
    });
  });

  describe('Health Checks', () => {
    it('should run health checks', async () => {
      const healthResult = await resilienceManager.runHealthCheck();
      expect(healthResult).toBeDefined();
      expect(healthResult.status).toBeDefined();
    });

    it('should get health status', () => {
      const healthStatus = resilienceManager.getHealthStatus();
      expect(healthStatus).toBeDefined();
    });
  });

  describe('Saga Pattern', () => {
    it('should create and execute saga', async () => {
      const saga = resilienceManager.createSaga('test-saga');
      
      saga.addStep({
        name: 'step1',
        execute: async (context: any) => {
          context.step1Result = 'completed';
          return 'step1-result';
        },
        compensate: async (context: any) => {
          context.step1Compensated = true;
        }
      });

      const context: any = { testData: 'initial' };
      const result = await resilienceManager.executeSaga(saga, context);

      expect(result.success).toBe(true);
      expect(context.step1Result).toBe('completed');
    });

    it('should compensate on failure', async () => {
      const saga = resilienceManager.createSaga('test-saga-fail');
      
      saga.addStep({
        name: 'step1',
        execute: async (context: any) => {
          context.step1Result = 'completed';
          return 'step1-result';
        },
        compensate: async (context: any) => {
          context.step1Compensated = true;
        }
      });

      saga.addStep({
        name: 'step2',
        execute: async (context: any) => {
          throw new Error('Step 2 failed');
        },
        compensate: async (context: any) => {
          context.step2Compensated = true;
        }
      });

      const context: any = { testData: 'initial' };
      const result = await resilienceManager.executeSaga(saga, context);

      expect(result.success).toBe(false);
      expect(context.step1Result).toBe('completed');
      expect(context.step1Compensated).toBe(true);
    });
  });

  describe('Metrics', () => {
    it('should provide service metrics', () => {
      const metrics = resilienceManager.getServiceMetrics();
      expect(metrics).toBeDefined();
      expect(metrics.serviceName).toBe('test-service');
      expect(metrics.circuitBreakers).toBeDefined();
      expect(metrics.health).toBeDefined();
    });

    it('should provide circuit breaker stats', () => {
      const stats = resilienceManager.getCircuitBreakerStats();
      expect(stats).toBeDefined();
      expect(typeof stats).toBe('object');
    });
  });
});

describe('Resilience Patterns', () => {
  let resilienceManager: any;

  beforeEach(async () => {
    // Reset global shutdown state for clean test environment
    resetGlobalShutdown();
    
    resilienceManager = createResilienceManager({
      serviceName: 'pattern-test-service',
      config: DefaultResilienceConfigs.apiService
    });
    await resilienceManager.initialize();
  });

  afterEach(async () => {
    if (resilienceManager && !resilienceManager.isShutdownInProgress()) {
      await resilienceManager.shutdown();
    }
  });

  describe('Database Operations', () => {
    it('should execute database operations with resilience', async () => {
      const mockDbOperation = jest.fn().mockResolvedValue({ rows: [{ id: 1 }] });

      const result = await ResiliencePatterns.databaseOperation(
        resilienceManager,
        mockDbOperation
      );

      expect(result).toEqual({ rows: [{ id: 1 }] });
      expect(mockDbOperation).toHaveBeenCalledTimes(1);
    });

    it('should retry database operations on failure', async () => {
      const mockDbOperation = jest.fn()
        .mockRejectedValueOnce(new Error('Connection reset'))
        .mockResolvedValue({ rows: [{ id: 1 }] });

      const result = await ResiliencePatterns.databaseOperation(
        resilienceManager,
        mockDbOperation
      );

      expect(result).toEqual({ rows: [{ id: 1 }] });
      expect(mockDbOperation).toHaveBeenCalledTimes(2);
    });
  });

  describe('External API Calls', () => {
    it('should execute external API calls with resilience', async () => {
      const mockApiCall = jest.fn().mockResolvedValue({ data: 'success' });

      const result = await ResiliencePatterns.externalApiCall(
        resilienceManager,
        mockApiCall
      );

      expect(result).toEqual({ data: 'success' });
      expect(mockApiCall).toHaveBeenCalledTimes(1);
    });
  });

  describe('Cache Operations', () => {
    it('should execute cache operations with fallback', async () => {
      const mockCacheOperation = jest.fn().mockResolvedValue('cached-data');
      const mockFallback = jest.fn().mockResolvedValue('fallback-data');

      const result = await ResiliencePatterns.cacheOperation(
        resilienceManager,
        mockCacheOperation,
        mockFallback
      );

      expect(result).toBe('cached-data');
      expect(mockCacheOperation).toHaveBeenCalledTimes(1);
      expect(mockFallback).not.toHaveBeenCalled();
    });

    it('should use fallback when cache fails', async () => {
      const mockCacheOperation = jest.fn().mockRejectedValue(new Error('Cache error'));
      const mockFallback = jest.fn().mockResolvedValue('fallback-data');

      // First, we need to trigger enough failures to open the circuit breaker
      const circuitBreaker = resilienceManager.getCircuitBreaker('cache');
      for (let i = 0; i < 3; i++) {
        try {
          await resilienceManager.executeWithCircuitBreaker('cache', mockCacheOperation);
        } catch (error) {
          // Expected to fail
        }
      }

      const result = await ResiliencePatterns.cacheOperation(
        resilienceManager,
        mockCacheOperation,
        mockFallback
      );

      expect(result).toBe('fallback-data');
      expect(mockFallback).toHaveBeenCalledTimes(1);
    });
  });
});