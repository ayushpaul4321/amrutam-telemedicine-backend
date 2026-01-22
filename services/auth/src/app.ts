import express from 'express';
import helmet from 'helmet';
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
import { AuthService } from './auth.service';
import { createAuthRoutes } from './auth.routes';
import { AuthConfig } from './types';

// Initialize tracing
const sdk = initializeTracing('auth-service');
const logger = createLogger('auth-service');

export function createApp(db: DatabaseConnection, config: AuthConfig): express.Application {
  const app = express();

  // Observability middleware
  app.use(correlationIdMiddleware());
  app.use(metricsMiddleware('auth-service'));

  // Security middleware
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    }
  }));

  // CORS configuration
  app.use(cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-ID']
  }));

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

  // Initialize auth service
  const authService = new AuthService(db, config);

  // Routes
  app.use('/auth', createAuthRoutes(authService));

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
      
      updateHealthMetrics('auth-service', true);
      
      res.status(200).json({
        success: true,
        data: {
          service: 'auth-service',
          status: 'healthy',
          timestamp: new Date().toISOString(),
          version: process.env.npm_package_version || '1.0.0',
          checks: {
            database: 'healthy'
          }
        }
      });
    } catch (error) {
      updateHealthMetrics('auth-service', false);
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

  // 404 handler
  app.use('*', (req, res) => {
    logger.warn('Endpoint not found', {
      method: req.method,
      path: req.path,
      ip: req.ip
    });

    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint not found',
        correlationId: req.correlationId || 'unknown'
      }
    });
  });

  // Global error handler
  app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error('Unhandled error', {
      error: error.message,
      stack: error.stack,
      path: req.path,
      method: req.method,
      ip: req.ip
    });

    trackBusinessMetric('error_occurred', 'auth-service');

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
}