import dotenv from 'dotenv';
import { Pool } from 'pg';
import { ConfigHelper, initializeCache } from '@amrutam/utils';
import { createApp } from './app';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3002;
const ENABLE_CACHE = process.env.ENABLE_CACHE !== 'false';

async function startServer() {
  try {
    // Initialize database connection
    const dbConfig = ConfigHelper.getDatabaseConfig();
    const pool = new Pool(dbConfig);

    // Test database connection
    const client = await pool.connect();
    console.log('✅ Database connected successfully');
    client.release();

    // Initialize cache if enabled
    if (ENABLE_CACHE) {
      try {
        await initializeCache({ prefix: 'user' });
        console.log('✅ Cache initialized successfully');
      } catch (error) {
        console.warn('⚠️  Cache initialization failed, continuing without cache:', error);
      }
    }

    // Create and start the Express app
    const app = createApp(pool, { enableCache: ENABLE_CACHE });

    const server = app.listen(PORT, () => {
      console.log(`🚀 User Service running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
      console.log(`🔗 API Base URL: http://localhost:${PORT}/api`);
      console.log(`💾 Cache enabled: ${ENABLE_CACHE}`);
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      console.log(`\n📡 Received ${signal}. Starting graceful shutdown...`);
      
      server.close(async () => {
        console.log('🔌 HTTP server closed');
        
        try {
          await pool.end();
          console.log('🗄️  Database connections closed');
          process.exit(0);
        } catch (error) {
          console.error('❌ Error during database shutdown:', error);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

startServer();