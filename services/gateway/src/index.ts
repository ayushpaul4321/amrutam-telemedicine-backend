import { createApp } from './app';
import { config } from './config';
import { GatewayTLSConfig } from './tls/tls-config';
import { logger } from './utils/logger';

async function startServer() {
  try {
    const app = createApp();
    
    // Determine if we should use HTTPS
    const useHttps = process.env.ENABLE_HTTPS === 'true' || process.env.NODE_ENV === 'production';
    
    let server;
    
    if (useHttps) {
      // Validate TLS configuration
      if (!GatewayTLSConfig.validateTLSConfig()) {
        throw new Error('Invalid TLS configuration');
      }
      
      // Create HTTPS server
      server = GatewayTLSConfig.createSecureServer(app);
      
      const certInfo = GatewayTLSConfig.getCertificateInfo();
      logger.info('HTTPS server configured', {
        certificate: {
          subject: certInfo.subject,
          issuer: certInfo.issuer,
          validFrom: certInfo.validFrom,
          validTo: certInfo.validTo
        }
      });
    } else {
      // Create HTTP server for development
      server = app.listen(config.port);
      logger.warn('Using HTTP server - not recommended for production');
    }
    
    server.listen(config.port, () => {
      logger.info('API Gateway started', {
        port: config.port,
        protocol: useHttps ? 'HTTPS' : 'HTTP',
        environment: process.env.NODE_ENV || 'development',
        services: Object.keys(config.services),
        security: {
          tls: useHttps,
          owaspProtection: true,
          rateLimiting: true,
          cors: true
        }
      });
    });

    // Setup graceful shutdown
    const gracefulShutdown = (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully`);
      server.close(() => {
        logger.info('Server closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled rejection', {
        reason,
        promise,
      });
      process.exit(1);
    });

  } catch (error) {
    logger.error('Failed to start server', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    process.exit(1);
  }
}

// Start the server
startServer();