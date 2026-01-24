import express, { Request, Response, NextFunction } from 'express';
import { config } from './config';
import { ProxyService } from './services/proxy.service';
import { authenticateToken, requireRole, optionalAuth } from './middleware/auth.middleware';
import { globalRateLimit, userRateLimit, strictRateLimit } from './middleware/rate-limit.middleware';
import { validateRequest, validationSchemas } from './middleware/validation.middleware';
import { 
  corsMiddleware, 
  securityHeaders, 
  correlationId, 
  requestLogger,
  validateContentType,
  requestSizeLimit 
} from './middleware/security.middleware';
import { owaspSecurityStack } from './middleware/owasp-security.middleware';
import { tlsSecurityHeaders } from './tls/tls-config';
import healthRoutes from './routes/health.routes';
import securityRoutes from './routes/security.routes';
import { logger } from './utils/logger';

export function createApp(): express.Application {
  const app = express();
  const proxyService = new ProxyService();

  // Trust proxy for accurate IP addresses
  app.set('trust proxy', 1);

  // TLS Security headers (must be first)
  app.use(tlsSecurityHeaders);

  // OWASP Top 10 Security middleware stack
  app.use(owaspSecurityStack);

  // Global middleware (order matters!)
  app.use(correlationId);
  app.use(requestLogger);
  app.use(securityHeaders);
  app.use(corsMiddleware);
  app.use(globalRateLimit);
  app.use(requestSizeLimit('10mb'));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Health check routes (no auth required)
  app.use('/', healthRoutes);

  // Security monitoring routes (admin only)
  app.use('/api/security', securityRoutes);

  // API documentation (no auth required)
  app.get('/api/docs', (req, res) => {
    res.json({
      name: 'Amrutam Telemedicine API Gateway',
      version: '1.0.0',
      description: 'API Gateway for Amrutam Telemedicine Platform',
      endpoints: {
        auth: '/api/auth/*',
        users: '/api/users/*',
        doctors: '/api/doctors/*',
        bookings: '/api/bookings/*',
        availability: '/api/availability/*',
        consultations: '/api/consultations/*',
        prescriptions: '/api/prescriptions/*',
        audit: '/api/audit/*',
      },
      health: {
        gateway: '/health',
        services: '/health/:serviceName',
        readiness: '/ready',
        liveness: '/live',
      },
    });
  });

  // Auth routes (no authentication required, but with validation)
  app.use('/api/auth/login', 
    validateContentType(['application/json']),
    validateRequest(validationSchemas.login),
    proxyService.createProxy(proxyService.findRoute('/api/auth')!)
  );

  app.use('/api/auth/register',
    validateContentType(['application/json']),
    validateRequest(validationSchemas.register),
    proxyService.createProxy(proxyService.findRoute('/api/auth')!)
  );

  // Other auth routes (MFA, refresh, etc.)
  app.use('/api/auth',
    proxyService.createProxy(proxyService.findRoute('/api/auth')!)
  );

  // Public routes (no authentication required)
  app.use('/api/doctors',
    optionalAuth,
    proxyService.createProxy(proxyService.findRoute('/api/doctors')!)
  );

  app.use('/api/availability',
    optionalAuth,
    proxyService.createProxy(proxyService.findRoute('/api/availability')!)
  );

  // Protected user routes
  app.use('/api/users/:userId',
    authenticateToken,
    userRateLimit,
    validateRequest({
      params: validationSchemas.updateProfile.params,
    }),
    (req: Request, res: Response, next: NextFunction) => {
      // Users can only access their own profile, admins can access any
      const { userId } = req.params;
      if (req.user?.role !== 'ADMIN' && req.user?.id !== userId) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'Access denied to this user profile',
            correlationId: req.headers['x-correlation-id'],
          },
        });
      }
      next();
    },
    proxyService.createProxy(proxyService.findRoute('/api/users')!)
  );

  app.use('/api/users',
    authenticateToken,
    userRateLimit,
    proxyService.createProxy(proxyService.findRoute('/api/users')!)
  );

  // Protected booking routes
  app.use('/api/bookings',
    authenticateToken,
    userRateLimit,
    validateContentType(['application/json']),
    (req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'POST') {
        return validateRequest(validationSchemas.createBooking)(req, res, next);
      }
      next();
    },
    proxyService.createProxy(proxyService.findRoute('/api/bookings')!)
  );

  // Protected consultation routes (doctors and patients only)
  app.use('/api/consultations',
    authenticateToken,
    requireRole(['DOCTOR', 'PATIENT']),
    userRateLimit,
    validateContentType(['application/json']),
    proxyService.createProxy(proxyService.findRoute('/api/consultations')!)
  );

  // Protected prescription routes (doctors and patients only)
  app.use('/api/prescriptions',
    authenticateToken,
    requireRole(['DOCTOR', 'PATIENT']),
    userRateLimit,
    validateContentType(['application/json']),
    (req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'POST') {
        return validateRequest(validationSchemas.createPrescription)(req, res, next);
      }
      next();
    },
    proxyService.createProxy(proxyService.findRoute('/api/prescriptions')!)
  );

  // Protected audit routes (admin only with strict rate limiting)
  app.use('/api/audit',
    authenticateToken,
    requireRole(['ADMIN']),
    strictRateLimit,
    proxyService.createProxy(proxyService.findRoute('/api/audit')!)
  );

  // Catch-all for undefined routes
  app.use('*', (req, res) => {
    const correlationId = req.headers['x-correlation-id'] as string;
    
    logger.warn('Route not found', {
      correlationId,
      path: req.originalUrl,
      method: req.method,
      ip: req.ip,
    });
    
    res.status(404).json({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'The requested endpoint does not exist',
        correlationId,
        details: {
          path: req.originalUrl,
          method: req.method,
        },
      },
    });
  });

  // Global error handler
  app.use((error: any, req: Request, res: Response, next: NextFunction) => {
    const correlationId = req.headers['x-correlation-id'] as string;
    
    logger.error('Unhandled error', {
      correlationId,
      error: error.message,
      stack: error.stack,
      path: req.path,
      method: req.method,
    });

    if (res.headersSent) {
      return next(error);
    }

    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
        correlationId,
      },
    });
  });

  return app;
}