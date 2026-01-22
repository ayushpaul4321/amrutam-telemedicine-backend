import dotenv from 'dotenv';
import { BookingApp } from './app';
import { DatabaseConfig } from '@amrutam/types';
import { MigrationRunner } from '@amrutam/utils';
import { bookingServiceMigrations } from './migrations/booking-service-migrations';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3002;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Database configuration
const dbConfig: DatabaseConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'amrutam_booking',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  ssl: process.env.DB_SSL === 'true',
  pool: {
    min: parseInt(process.env.DB_POOL_MIN || '2'),
    max: parseInt(process.env.DB_POOL_MAX || '20'),
    idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '10000'),
    connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '30000')
  }
};

const ENABLE_CACHE = process.env.ENABLE_CACHE !== 'false';

async function startServer() {
  try {
    console.log('🚀 Starting Amrutam Booking Service...');
    console.log(`Environment: ${NODE_ENV}`);
    console.log(`Database: ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);

    // Event bus configuration
    const eventBusConfig = {
      redisUrl: process.env.REDIS_URL || 'redis://localhost:6379'
    };

    // Initialize the application
    const app = new BookingApp(dbConfig, eventBusConfig, { enableCache: ENABLE_CACHE });
    const db = app.getDatabaseConnection();

    // Initialize event bus connection and cache
    console.log('🔗 Connecting to event bus and initializing cache...');
    await app.initialize();
    console.log('✅ Event bus connected and cache initialized');

    // Run database migrations
    console.log('📦 Running database migrations...');
    const migrationRunner = new MigrationRunner(db);
    await migrationRunner.runMigrations(bookingServiceMigrations);
    console.log('✅ Database migrations completed');

    // Start the server
    const server = app.getApp().listen(PORT, () => {
      console.log(`🎯 Booking Service is running on port ${PORT}`);
      console.log(`📚 API Documentation: http://localhost:${PORT}/api/v1/docs`);
      console.log(`🏥 Health Check: http://localhost:${PORT}/health`);
      console.log(`💾 Cache enabled: ${ENABLE_CACHE}`);
      console.log('🔥 Service is ready to accept requests!');
    });

    // Graceful shutdown handling
    const gracefulShutdown = async (signal: string) => {
      console.log(`\n📡 Received ${signal}. Starting graceful shutdown...`);
      
      server.close(async () => {
        console.log('🔌 HTTP server closed');
        
        try {
          await app.close();
          console.log('💾 Database connections closed');
          console.log('🔗 Event bus disconnected');
          console.log('👋 Booking Service shutdown complete');
          process.exit(0);
        } catch (error) {
          console.error('❌ Error during shutdown:', error);
          process.exit(1);
        }
      });

      // Force shutdown after 30 seconds
      setTimeout(() => {
        console.error('⏰ Forced shutdown after 30 seconds');
        process.exit(1);
      }, 30000);
    };

    // Handle shutdown signals
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error('💥 Uncaught Exception:', error);
      gracefulShutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
      gracefulShutdown('unhandledRejection');
    });

  } catch (error) {
    console.error('❌ Failed to start Booking Service:', error);
    process.exit(1);
  }
}

// Start the server
startServer();