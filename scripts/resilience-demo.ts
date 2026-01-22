#!/usr/bin/env ts-node

import { 
  createResilienceManager, 
  DefaultResilienceConfigs,
  ResiliencePatterns
} from '../shared/utils/src/resilience';

async function demonstrateResiliencePatterns() {
  console.log('🔧 Resilience Patterns Demo');
  console.log('============================\n');

  // Create resilience manager
  const resilienceManager = createResilienceManager({
    serviceName: 'demo-service',
    config: DefaultResilienceConfigs.apiService
  });

  await resilienceManager.initialize();
  console.log('✅ Resilience manager initialized\n');

  // 1. Circuit Breaker Demo
  console.log('1. Circuit Breaker Pattern');
  console.log('---------------------------');
  
  const circuitBreaker = resilienceManager.getCircuitBreaker('database');
  console.log(`Initial circuit breaker state: ${circuitBreaker?.getStats().state}`);

  // Simulate successful operations
  console.log('Executing successful operations...');
  for (let i = 0; i < 3; i++) {
    try {
      await resilienceManager.executeWithCircuitBreaker('database', async () => {
        console.log(`  ✓ Database operation ${i + 1} succeeded`);
        return 'success';
      });
    } catch (error) {
      console.log(`  ✗ Operation ${i + 1} failed: ${error}`);
    }
  }

  // Simulate failures to open circuit breaker
  console.log('\nSimulating failures to open circuit breaker...');
  for (let i = 0; i < 6; i++) {
    try {
      await resilienceManager.executeWithCircuitBreaker('database', async () => {
        throw new Error('Database connection failed');
      });
    } catch (error) {
      console.log(`  ✗ Operation ${i + 1} failed: Database connection failed`);
    }
  }

  console.log(`Circuit breaker state after failures: ${circuitBreaker?.getStats().state}\n`);

  // 2. Retry Pattern Demo
  console.log('2. Retry Pattern');
  console.log('----------------');
  
  let attemptCount = 0;
  try {
    const result = await resilienceManager.executeWithRetry(async () => {
      attemptCount++;
      if (attemptCount < 3) {
        console.log(`  ✗ Attempt ${attemptCount} failed (simulated network error)`);
        throw new Error('Network timeout');
      }
      console.log(`  ✓ Attempt ${attemptCount} succeeded`);
      return 'success after retries';
    }, {
      maxAttempts: 3,
      baseDelay: 100
    });
    console.log(`Final result: ${result}\n`);
  } catch (error) {
    console.log(`Retry failed: ${error}\n`);
  }

  // 3. Saga Pattern Demo
  console.log('3. Saga Pattern (Distributed Transaction)');
  console.log('------------------------------------------');
  
  const saga = resilienceManager.createSaga('demo-booking-saga');
  
  // Add steps to the saga
  saga.addStep({
    name: 'reserve-slot',
    execute: async (context: any) => {
      console.log('  ✓ Step 1: Availability slot reserved');
      context.slotReserved = true;
      return { slotId: 'slot-123' };
    },
    compensate: async (context: any) => {
      console.log('  ↩ Compensating: Releasing availability slot');
      context.slotReserved = false;
    }
  });

  saga.addStep({
    name: 'create-booking',
    execute: async (context: any) => {
      console.log('  ✓ Step 2: Booking record created');
      context.bookingCreated = true;
      return { bookingId: 'booking-456' };
    },
    compensate: async (context: any) => {
      console.log('  ↩ Compensating: Deleting booking record');
      context.bookingCreated = false;
    }
  });

  saga.addStep({
    name: 'process-payment',
    execute: async (context: any) => {
      // Simulate payment failure
      console.log('  ✗ Step 3: Payment processing failed');
      throw new Error('Payment gateway timeout');
    },
    compensate: async (context: any) => {
      console.log('  ↩ Compensating: Refunding payment');
    }
  });

  const sagaContext = { bookingId: 'demo-booking' };
  const sagaResult = await resilienceManager.executeSaga(saga, sagaContext);
  
  console.log(`Saga result: ${sagaResult.success ? 'SUCCESS' : 'FAILED'}`);
  console.log(`Completed steps: ${sagaResult.completedSteps.join(', ')}`);
  console.log(`Context after saga: ${JSON.stringify(sagaContext, null, 2)}\n`);

  // 4. Health Check Demo
  console.log('4. Health Check Pattern');
  console.log('-----------------------');
  
  const healthResult = await resilienceManager.runHealthCheck();
  console.log(`System health status: ${healthResult.status}`);
  console.log(`Health checks: ${Object.keys(healthResult.checks).join(', ')}\n`);

  // 5. Resilience Patterns Demo
  console.log('5. Combined Resilience Patterns');
  console.log('--------------------------------');
  
  // Database operation with full resilience
  try {
    const dbResult = await ResiliencePatterns.databaseOperation(
      resilienceManager,
      async () => {
        console.log('  ✓ Database operation with circuit breaker + retry');
        return { rows: [{ id: 1, name: 'test' }] };
      }
    );
    console.log(`Database result: ${JSON.stringify(dbResult)}`);
  } catch (error) {
    console.log(`Database operation failed: ${error}`);
  }

  // External API call with resilience
  try {
    const apiResult = await ResiliencePatterns.externalApiCall(
      resilienceManager,
      async () => {
        console.log('  ✓ External API call with circuit breaker + retry');
        return { data: 'API response' };
      }
    );
    console.log(`API result: ${JSON.stringify(apiResult)}`);
  } catch (error) {
    console.log(`API call failed: ${error}`);
  }

  // Cache operation with fallback
  try {
    const cacheResult = await ResiliencePatterns.cacheOperation(
      resilienceManager,
      async () => {
        console.log('  ✓ Cache operation');
        return 'cached-data';
      },
      async () => {
        console.log('  ↩ Cache fallback');
        return 'fallback-data';
      }
    );
    console.log(`Cache result: ${cacheResult}\n`);
  } catch (error) {
    console.log(`Cache operation failed: ${error}\n`);
  }

  // 6. Metrics and Monitoring
  console.log('6. Metrics and Monitoring');
  console.log('-------------------------');
  
  const metrics = resilienceManager.getServiceMetrics();
  console.log('Service metrics:');
  console.log(`- Service name: ${metrics.serviceName}`);
  console.log(`- Circuit breakers: ${Object.keys(metrics.circuitBreakers).length}`);
  console.log(`- Health checks: ${Object.keys(metrics.health).length}`);
  console.log(`- Shutdown handlers: ${metrics.shutdown.handlers.length}\n`);

  // Graceful shutdown
  console.log('7. Graceful Shutdown');
  console.log('--------------------');
  console.log('Initiating graceful shutdown...');
  
  // Set test environment to prevent process.exit
  process.env.NODE_ENV = 'test';
  await resilienceManager.shutdown();
  
  console.log('✅ Demo completed successfully!');
}

// Run the demo
if (require.main === module) {
  demonstrateResiliencePatterns()
    .then(() => {
      console.log('\n🎉 Resilience patterns demonstration completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Demo failed:', error);
      process.exit(1);
    });
}

export { demonstrateResiliencePatterns };