#!/usr/bin/env ts-node

/**
 * Event Bus Demonstration Script
 * 
 * This script demonstrates the enhanced event bus functionality including:
 * - Event publishing with correlation and tracing
 * - Event consumption with error handling
 * - Dead letter queue management
 * - Event bus monitoring and health checks
 * - Asynchronous processing patterns
 */

import { EventBus, EventBusService, EventBusManager } from '../shared/utils/src';
import winston from 'winston';

// Configure logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.colorize(),
    winston.format.simple()
  ),
  transports: [
    new winston.transports.Console()
  ]
});

async function demonstrateEventBus() {
  logger.info('🚀 Starting Event Bus Demonstration');

  // Initialize Event Bus
  const eventBus = new EventBus({
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    streamPrefix: 'demo-events',
    maxRetries: 3,
    retryDelay: 1000,
    deadLetterStream: 'demo-dead-letter-queue',
    enableTracing: true,
    enableMetrics: true,
    logger
  });

  // Initialize Event Bus Service
  const eventBusService = new EventBusService(eventBus, 'demo-service', logger);

  // Initialize Event Bus Manager
  const eventBusManager = new EventBusManager({
    eventBus,
    logger,
    monitoringInterval: 10000, // 10 seconds for demo
    alertThresholds: {
      maxPendingMessages: 10,
      maxDeadLetterMessages: 5,
      maxFailureRate: 0.1
    }
  });

  try {
    // Connect to Redis
    logger.info('🔗 Connecting to Redis...');
    await eventBus.connect();
    logger.info('✅ Connected to Redis');

    // Start monitoring
    logger.info('📊 Starting event bus monitoring...');
    await eventBusService.startMonitoring();
    logger.info('✅ Monitoring started');

    // Demonstrate event publishing with correlation
    logger.info('📤 Publishing booking events with correlation...');
    
    const eventContext = await eventBusService.createEventContext(undefined, {
      userId: 'demo-user-123',
      sessionId: 'demo-session-456',
      ipAddress: '192.168.1.100',
      userAgent: 'Demo-Client/1.0'
    });

    // Publish a consultation booked event
    const messageId1 = await eventBusService.publishBookingEvent(
      'CONSULTATION_BOOKED',
      'consultation-123',
      {
        consultationId: 'consultation-123',
        patientId: 'patient-456',
        doctorId: 'doctor-789',
        slotId: 'slot-101',
        scheduledAt: new Date().toISOString(),
        notes: 'Regular checkup'
      },
      {
        context: eventContext,
        retryOnFailure: true,
        maxRetries: 3
      }
    );

    logger.info(`✅ Published CONSULTATION_BOOKED event: ${messageId1}`);

    // Publish a related event with causation
    const relatedContext = await eventBusService.enrichEventWithContext({
      id: messageId1,
      type: 'CONSULTATION_BOOKED',
      aggregateId: 'consultation-123',
      aggregateType: 'consultation',
      data: {},
      metadata: eventContext
    });

    const messageId2 = await eventBusService.publishNotificationEvent(
      'BOOKING_CONFIRMATION_SENT',
      'notification-789',
      {
        notificationId: 'notification-789',
        recipientId: 'patient-456',
        type: 'email',
        subject: 'Consultation Booked',
        sentAt: new Date().toISOString()
      },
      {
        context: relatedContext,
        retryOnFailure: true
      }
    );

    logger.info(`✅ Published BOOKING_CONFIRMATION_SENT event: ${messageId2}`);

    // Set up event consumer
    logger.info('👂 Setting up event consumer...');
    
    let eventsProcessed = 0;
    const maxEvents = 2;

    await eventBus.subscribe({
      consumerGroup: 'demo-consumer-group',
      consumerName: 'demo-consumer',
      streamName: 'booking',
      handler: async (event) => {
        logger.info(`🔄 Processing event: ${event.type}`, {
          eventId: event.id,
          correlationId: event.metadata.correlationId,
          traceId: event.metadata.traceId,
          spanId: event.metadata.spanId
        });

        // Simulate processing time
        await new Promise(resolve => setTimeout(resolve, 100));

        eventsProcessed++;
        logger.info(`✅ Processed event: ${event.type} (${eventsProcessed}/${maxEvents})`);
      },
      onError: async (error, event) => {
        logger.error('❌ Error processing event:', {
          error: error.message,
          eventId: event?.id,
          eventType: event?.type
        });
      }
    });

    // Start consuming events
    logger.info('🎯 Starting event consumers...');
    await eventBus.startConsumers();

    // Wait for events to be processed
    logger.info('⏳ Waiting for events to be processed...');
    let attempts = 0;
    const maxAttempts = 30; // 30 seconds timeout

    while (eventsProcessed < maxEvents && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      attempts++;
      
      if (attempts % 5 === 0) {
        logger.info(`⏳ Still waiting... (${eventsProcessed}/${maxEvents} processed, ${attempts}/${maxAttempts} attempts)`);
      }
    }

    if (eventsProcessed === maxEvents) {
      logger.info('🎉 All events processed successfully!');
    } else {
      logger.warn(`⚠️ Only ${eventsProcessed}/${maxEvents} events processed within timeout`);
    }

    // Demonstrate health monitoring
    logger.info('🏥 Checking event bus health...');
    const healthStatus = await eventBusService.getEventBusHealth();
    logger.info('Health Status:', healthStatus);

    // Get metrics
    logger.info('📈 Getting event bus metrics...');
    const metrics = await eventBusService.getEventBusMetrics();
    logger.info('Metrics:', metrics);

    // Generate health report
    logger.info('📋 Generating health report...');
    const healthReport = await eventBusService.getManagerHealthReport();
    logger.info('Health Report:', {
      overall: healthReport.overall,
      alerts: healthReport.alerts,
      streamsCount: healthReport.streams.length,
      deadLetterCount: healthReport.deadLetterQueue.messageCount
    });

    // Demonstrate dead letter queue management
    logger.info('💀 Checking dead letter queue...');
    const deadLetterStatus = await eventBusManager.getDeadLetterQueueStatus();
    logger.info('Dead Letter Queue Status:', {
      messageCount: deadLetterStatus.messageCount,
      oldestMessage: deadLetterStatus.oldestMessage,
      newestMessage: deadLetterStatus.newestMessage
    });

    // Demonstrate stream metrics
    logger.info('📊 Getting stream metrics...');
    const streamMetrics = await eventBusManager.getStreamMetrics(['booking', 'notification']);
    logger.info('Stream Metrics:', streamMetrics);

    logger.info('🎯 Event Bus demonstration completed successfully!');

  } catch (error) {
    logger.error('❌ Error during demonstration:', error);
  } finally {
    // Cleanup
    logger.info('🧹 Cleaning up...');
    
    try {
      await eventBusService.stopMonitoring();
      await eventBus.stopConsumers();
      await eventBus.disconnect();
      logger.info('✅ Cleanup completed');
    } catch (error) {
      logger.error('❌ Error during cleanup:', error);
    }
  }
}

// Run the demonstration
if (require.main === module) {
  demonstrateEventBus()
    .then(() => {
      logger.info('👋 Demonstration finished');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('💥 Demonstration failed:', error);
      process.exit(1);
    });
}

export { demonstrateEventBus };