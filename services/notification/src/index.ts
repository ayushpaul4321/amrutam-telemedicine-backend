import dotenv from 'dotenv';
import winston from 'winston';
import { EventBus, EventBusService } from '@amrutam/utils';
import { EmailService } from './services/email.service';
import { TemplateService } from './services/template.service';
import { NotificationService } from './services/notification.service';
import { BookingEventsConsumer } from './consumers/booking-events.consumer';

// Load environment variables
dotenv.config();

// Configure logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/notification-service.log' })
  ]
});

async function startNotificationService() {
  try {
    logger.info('Starting Notification Service...');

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