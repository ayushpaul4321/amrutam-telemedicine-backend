import dotenv from 'dotenv';
import winston from 'winston';
import { DatabaseConnection, EventBus, EventBusService } from '@amrutam/utils';
import { EncryptionService } from './services/encryption.service';
import { AuditRepository } from './repositories/audit.repository';
import { AuditEventsConsumer } from './consumers/audit-events.consumer';
import { createAuditApp } from './app';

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
    new winston.transports.File({ filename: 'logs/audit-service.log' })
  ]
});

async function startAuditService() {
  try {
    logger.info('Starting Audit Service...');

    // Initialize database connection
    const db = DatabaseConnection.getInstance({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'amrutam_telemedicine',
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      ssl: process.env.DB_SSL === 'true'
    });
    // Database connection is established automatically

    // Initialize encryption service
    const encryptionService = new EncryptionService(
      process.env.AUDIT_ENCRYPTION_KEY || 'default-key-change-in-production'
    );

    // Initialize repositories
    const auditRepository = new AuditRepository(db, encryptionService);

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
    const eventBusService = new EventBusService(eventBus, 'audit-service', logger);
    await eventBusService.startMonitoring();

    // Set up event consumers
    const auditEventsConsumer = new AuditEventsConsumer(auditRepository, logger);
    await eventBus.subscribe(auditEventsConsumer.getConsumer());

    // Start consuming events
    await eventBus.startConsumers();

    // Create and start HTTP server
    const app = createAuditApp(db, encryptionService, logger);
    const port = process.env.PORT || 3005;
    
    const server = app.listen(port, () => {
      logger.info(`Audit Service HTTP server listening on port ${port}`);
    });

    logger.info('Audit Service started successfully');

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);
      
      try {
        server.close();
        await eventBusService.stopMonitoring();
        await eventBus.stopConsumers();
        await eventBus.disconnect();
        await db.close();
        logger.info('Audit Service shut down successfully');
        process.exit(0);
      } catch (error) {
        logger.error('Error during shutdown:', error);
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    logger.error('Failed to start Audit Service:', error);
    process.exit(1);
  }
}

// Start the service
startAuditService().catch((error) => {
  console.error('Unhandled error starting Audit Service:', error);
  process.exit(1);
});