import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { Pool } from 'pg';
import { ConfigHelper, initializeCache } from '@amrutam/utils';
import { 
  initializeTracing, 
  createLogger, 
  correlationIdMiddleware, 
  metricsMiddleware,
  prometheusRegister,
  updateHealthMetrics,
  trackBusinessMetric
} from '@amrutam/utils';
import { createUserRoutes } from './routes/user.routes';
import { createDoctorRoutes } from './routes/doctor.routes';
import { createCacheRoutes } from './routes/cache.routes';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';

// Initialize tracing
const sdk = initializeTracing('user-service');
const logger = createLogger('user-service');

export const createApp = (pool: Pool, options?: { enableCache?: boolean }): express.Application => {
  const app = express();
  const cacheEnabled = options?.enableCache ?? true;

  // Observability middleware
  app.use(correlationIdMiddleware());
  app.use(metricsMiddleware('user-service'));

  // Security middleware
  app.use(helmet());
  app.use(cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true
  }));

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this IP, please try again later.',
        correlationId: 'rate-limit-' + Date.now()
      }
    }
  });

  app.use(limiter);

  // Body parsing middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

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
      await pool.query('SELECT 1');
      
      updateHealthMetrics('user-service', true);
      
      res.json({
        success: true,
        data: {
          service: 'user-service',
          status: 'healthy',
          timestamp: new Date().toISOString(),
          version: process.env.npm_package_version || '1.0.0',
          cache: {
            enabled: cacheEnabled
          },
          checks: {
            database: 'healthy'
          }
        }
      });
    } catch (error) {
      updateHealthMetrics('user-service', false);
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

  // API routes
  app.use('/api/users', createUserRoutes(pool, cacheEnabled));
  app.use('/api/doctors', createDoctorRoutes(pool, cacheEnabled));
  
  // Cache management routes
  if (cacheEnabled) {
    app.use('/api/cache', createCacheRoutes(pool));
  }

  // Error handling
  app.use(notFoundHandler);
  app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error('Unhandled error', {
      error: error.message,
      stack: error.stack,
      path: req.path,
      method: req.method,
      ip: req.ip
    });

    trackBusinessMetric('error_occurred', 'user-service');

    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
        correlationId: req.correlationId || 'unknown'
      }
    });
  });

  return app;
};

export default createApp;

export default createApp;