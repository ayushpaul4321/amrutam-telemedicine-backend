import express from 'express';
import cors from 'cors';
import { DatabaseConnection } from '@amrutam/utils';
import { 
  initializeTracing, 
  createLogger, 
  correlationIdMiddleware, 
  metricsMiddleware,
  prometheusRegister,
  updateHealthMetrics,
  trackBusinessMetric
} from '@amrutam/utils';
import { EncryptionService } from './services/encryption.service';
import { AuditRepository } from './repositories/audit.repository';
import { AuditController } from './controllers/audit.controller';
import { createAuditRoutes } from './routes/audit.routes';

// Initialize tracing
const sdk = initializeTracing('audit-service');
const logger = createLogger('audit-service');

export function createAuditApp(
  db: DatabaseConnection,
  encryptionService: EncryptionService
): express.Application {
  const app = express();

  // Observability middleware
  app.use(correlationIdMiddleware());
  app.use(metricsMiddleware('audit-service'));

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Request logging middleware
  app.use((req, res, next) => {
    const start = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - start;
      logger.info('HTTP Request', {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        duration,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
    });
    
    next();
  });

  // Initialize repositories and controllers
  const auditRepository = new AuditRepository(db, encryptionService);
  const auditController = new AuditController(auditRepository, logger);

  // Routes
  app.use('/api/audit', createAuditRoutes(auditController));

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

  // Health check endpoint
  app.get('/health', async (req, res) => {
    try {
      // Check database connectivity
      await db.query('SELECT 1');
      
      updateHealthMetrics('audit-service', true);
      
      res.json({
        success: true,
        data: {
          service: 'audit-service',
          status: 'healthy',
          timestamp: new Date().toISOString(),
          version: process.env.npm_package_version || '1.0.0',
          checks: {
            database: 'healthy'
          }
        }
      });
    } catch (error) {
      updateHealthMetrics('audit-service', false);
      logger.error('Health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      
      res.status(503).json({
        success: false,
        error: {
          code: 'SERVICE_UNHEALTHY',
          message: 'Service health check failed',
          checks: {
            database: 'unhealthy'
          }
        }
      });
    }
  });

  // Error handling middleware
  app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error('Unhandled error in audit service', {
      error: error.message,
      stack: error.stack,
      correlationId: req.headers['x-correlation-id']
    });

    trackBusinessMetric('error_occurred', 'audit-service');

    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
        correlationId: req.headers['x-correlation-id'] || 'unknown'
      }
    });
  });

  return app;
}