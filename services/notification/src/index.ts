import dotenv from 'dotenv';
import express from 'express';
import { EventBus, EventBusService } from '@amrutam/utils';
import { 
  initializeTracing, 
  createLogger, 
  correlationIdMiddleware, 
  metricsMiddleware,
  prometheusRegister,
  updateHealthMetrics,
  trackBusinessMetric
} from '@amrutam/utils';
import { EmailService } from './services/email.service';
import { TemplateService } from './services/template.service';
import { NotificationService } from './services/notification.service';
import { BookingEventsConsumer } from './consumers/booking-events.consumer';

// Load environment variables
dotenv.config();

// Initialize tracing
const sdk = initializeTracing('notification-service');
const logger = createLogger('notification-service');

async function startNotificationService() {
  try {
    logger.info('Starting Notification Service...');

    // Create Express app for health checks and metrics
    const app = express();
    
    // Observability middleware
    app.use(correlationIdMiddleware());
    app.use(metricsMiddleware('notification-service'));
    
    app.use(express.json());

    // Initialize services
    const emailService = new EmailService(
      {
        host: process.env.SMTP_HOST || 'localhost',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER || '',
          pass: process.env.SMTP_PASS || ''
        }
      },
      process.env.FROM_EMAIL || 'noreply@amrutam.com',
      process.env.FROM_NAME || 'Amrutam Telemedicine',
      logger
    );

    // Verify email connection
    const emailConnected = await emailService.verifyConnection();
    if (!emailConnected) {
      logger.warn('Email service connection failed, notifications may not work properly');
    }

    const templateService = new TemplateService();
    const notificationService = new NotificationService(emailService, templateService, logger);

    // Initialize event bus
    const eventBus = new EventBus({
      redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
      streamPrefix: 'events',
      maxRetries: 3,
      retryDelay: 1000,
      deadLetterStream: 'dead-letter-queue',
      enableTracing: true,
      enableMetrics: true,
      logger
    });

    await eventBus.connect();

    // Initialize event bus service
    const eventBusService = new EventBusService(eventBus, 'notification-service', logger);
    await eventBusService.startMonitoring();

    // Set up event consumers
    const bookingEventsConsumer = new BookingEventsConsumer(notificationService, logger);
    await eventBus.subscribe(bookingEventsConsumer.getConsumer());

    // Start consuming events
    await eventBus.startConsumers();

    // Health check endpoint
    app.get('/health', async (req, res) => {
      try {
        const emailHealthy = await emailService.verifyConnection();
        const eventBusHealth = await eventBusService.getEventBusHealth();
        
        updateHealthMetrics('notification-service', emailHealthy && eventBusHealth.status === 'healthy');
        
        res.json({
          success: true,
          data: {
            service: 'notification-service',
            status: 'healthy',
            timestamp: new Date().toISOString(),
            version: process.env.npm_package_version || '1.0.0',
            checks: {
              email: emailHealthy ? 'healthy' : 'unhealthy',
              eventBus: eventBusHealth.status
            }
          }
        });
      } catch (error) {
        updateHealthMetrics('notification-service', false);
        logger.error('Health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
        
        res.status(503).json({
          success: false,
          error: {
            code: 'SERVICE_UNHEALTHY',
            message: 'Service health check failed'
          }
        });
      }
    });

    // Metrics endpoint
    app.get('/metrics', async (req, res) => {
      try {
        res.set('Content-Type', prometheusRegister.contentType);
        res.end(await prometheusRegister.metrics());
      } catch (error) {
        logger.error('Error generating metrics', { error: error instanceof Error ? error.message : 'Unknown error' });
        res.status(500).end();
      }
    });

    // Start HTTP server for health checks
    const port = process.env.PORT || 3006;
    app.listen(port, () => {
      logger.info(`Notification Service HTTP server listening on port ${port}`);
    });

    logger.info('Notification Service started successfully');

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);
      
      try {
        await eventBusService.stopMonitoring();
        await eventBus.stopConsumers();
        await eventBus.disconnect();
        logger.info('Notification Service shut down successfully');
        process.exit(0);
      } catch (error) {
        logger.error('Error during shutdown:', error);
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    logger.error('Failed to start Notification Service:', error);
    process.exit(1);
  }
}

// Start the service
startNotificationService().catch((error) => {
  console.error('Unhandled error starting Notification Service:', error);
  process.exit(1);
});