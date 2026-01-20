import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { DatabaseConnection } from '@amrutam/utils';
import { AuthService } from './auth.service';
import { createAuthRoutes } from './auth.routes';
import { AuthConfig } from './types';

export function createApp(db: DatabaseConnection, config: AuthConfig): express.Application {
  const app = express();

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

  // Request correlation ID middleware
  app.use((req, res, next) => {
    if (!req.headers['x-correlation-id']) {
      req.headers['x-correlation-id'] = `auth-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    res.setHeader('X-Correlation-ID', req.headers['x-correlation-id'] as string);
    next();
  });

  // Request logging middleware
  app.use((req, res, next) => {
    const start = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`${req.method} ${req.path} - ${res.statusCode} - ${duration}ms - ${req.ip}`);
    });
    
    next();
  });

  // Initialize auth service
  const authService = new AuthService(db, config);

  // Routes
  app.use('/auth', createAuthRoutes(authService));

  // Health check endpoint
  app.get('/health', (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        service: 'auth-service',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || '1.0.0'
      }
    });
  });

  // 404 handler
  app.use('*', (req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint not found',
        correlationId: req.headers['x-correlation-id'] as string || 'unknown'
      }
    });
  });

  // Global error handler
  app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled error:', {
      error: error.message,
      stack: error.stack,
      correlationId: req.headers['x-correlation-id'],
      path: req.path,
      method: req.method,
      ip: req.ip
    });

    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
        correlationId: req.headers['x-correlation-id'] as string || 'unknown'
      }
    });
  });

  return app;
}