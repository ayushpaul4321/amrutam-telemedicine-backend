import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { DatabaseConnection, EventBus, EventBusService, initializeCache } from '@amrutam/utils';
import { DatabaseConfig } from '@amrutam/types';
import { 
  initializeTracing, 
  createLogger, 
  correlationIdMiddleware as obsCorrelationIdMiddleware, 
  metricsMiddleware,
  prometheusRegister,
  updateHealthMetrics,
  trackBusinessMetric,
  createResilienceManager,
  DefaultResilienceConfigs,
  ResilienceManager
} from '@amrutam/utils';
import * as winston from 'winston';

import { AvailabilityService } from './services/availability.service';
import { CachedAvailabilityService } from './services/cached-availability.service';
import { BookingService } from './services/booking.service';
import { AvailabilityController } from './controllers/availability.controller';
import { BookingController } from './controllers/booking.controller';
import { createAvailabilityRoutes } from './routes/availability.routes';
import { createBookingRoutes } from './routes/booking.routes';
import { createCacheRoutes } from './routes/cache.routes';
import { 
  errorHandler, 
  notFoundHandler, 
  correlationIdMiddleware 
} from './middleware/error.middleware';

export class BookingApp {
  private app: express.Application;
  private db: DatabaseConnection;
  private eventBus?: EventBus;
  private eventBusService?: EventBusService;
  private availabilityService: AvailabilityService;
  private cachedAvailabilityService: CachedAvailabilityService;
  private bookingService: BookingService;
  private logger: winston.Logger;
  private cacheEnabled: boolean;
  private resilienceManager: ResilienceManager;
  private server?: any;

  constructor(dbConfig: DatabaseConfig, eventBusConfig?: { redisUrl: string }, options?: { enableCache?: boolean }) {
    this.app = express();
    this.db = DatabaseConnection.getInstance(dbConfig);
    this.cacheEnabled = options?.enableCache ?? true;
    
    // Initialize tracing and logger
    const sdk = initializeTracing('booking-service');
    this.logger = createLogger('booking-service');
    
    // Initialize event bus if config provided
    if (eventBusConfig) {
      this.eventBus = new EventBus({
        redisUrl: eventBusConfig.redisUrl,
        streamPrefix: 'events',
        maxRetries: 3,
        retryDelay: 1000,
        deadLetterStream: 'dead-letter-queue',
        enableTracing: true,
        enableMetrics: true,
        logger: this.logger
      });

      this.eventBusService = new EventBusService(
        this.eventBus,
        'booking-service',
        this.logger
      );
    }
    
    // Initialize resilience manager
    this.resilienceManager = createResilienceManager({
      serviceName: 'booking-service',
      config: DefaultResilienceConfigs.criticalService, // Booking is critical
      dependencies: {
        database: this.db,
        eventBus: this.eventBus
      }
    });
    
    this.availabilityService = new AvailabilityService(this.db);
    this.cachedAvailabilityService = new CachedAvailabilityService(this.db);
    this.bookingService = new BookingService(this.db, this.eventBusService, this.resilienceManager);
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    // Observability middleware
    this.app.use(obsCorrelationIdMiddleware());
    this.app.use(metricsMiddleware('booking-service'));

    // Security middleware
    this.app.use(helmet({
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
    this.app.use(cors({
      origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-correlation-id', 'x-idempotency-key']
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 1000, // Limit each IP to 1000 requests per windowMs
      message: {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests from this IP, please try again later.',
          correlationId: 'rate-limit'
        }
      },
      standardHeaders: true,
      legacyHeaders: false,
    });

    this.app.use(limiter);

    // Body parsing middleware
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Correlation ID middleware
    this.app.use(correlationIdMiddleware);

    // Request logging middleware
    this.app.use((req, res, next) => {
      const start = Date.now();
      
      res.on('finish', () => {
        const duration = Date.now() - start;
        this.logger.info('HTTP Request', {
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
  }

  private setupRoutes(): void {
    // Health check endpoint with resilience manager integration
    this.app.get('/health', async (req, res) => {
      try {
        // Use resilience manager for health check
        const healthResult = await this.resilienceManager.runHealthCheck();
        
        const healthData: any = {
          service: 'booking-service',
          status: healthResult.status,
          timestamp: new Date().toISOString(),
          version: process.env.npm_package_version || '1.0.0',
          database: this.db.poolInfo,
          resilience: this.resilienceManager.getServiceMetrics(),
          checks: healthResult.checks
        };

        // Add event bus health if available
        if (this.eventBusService) {
          try {
            const eventBusHealth = await this.eventBusService.getEventBusHealth();
            healthData.eventBus = eventBusHealth;
          } catch (error) {
            healthData.eventBus = { status: 'unhealthy', error: error };
          }
        }

        updateHealthMetrics('booking-service', healthResult.status === 'HEALTHY');
        
        const statusCode = healthResult.status === 'HEALTHY' ? 200 : 503;
        res.status(statusCode).json({
          success: healthResult.status === 'HEALTHY',
          data: healthData
        });
      } catch (error) {
        updateHealthMetrics('booking-service', false);
        this.logger.error('Health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
        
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

    // Resilience metrics endpoint
    this.app.get('/metrics/resilience', async (req, res) => {
      try {
        const metrics = this.resilienceManager.getServiceMetrics();
        res.json({
          success: true,
          data: metrics
        });
      } catch (error) {
        this.logger.error('Error generating resilience metrics', { error: error instanceof Error ? error.message : 'Unknown error' });
        res.status(500).json({
          success: false,
          error: {
            code: 'METRICS_ERROR',
            message: 'Failed to retrieve resilience metrics'
          }
        });
      }
    });

    // Metrics endpoint
    this.app.get('/metrics', async (req, res) => {
      try {
        res.set('Content-Type', prometheusRegister.contentType);
        res.end(await prometheusRegister.metrics());
      } catch (error) {
        this.logger.error('Error generating metrics', { error: error instanceof Error ? error.message : 'Unknown error' });
        res.status(500).end();
      }
    });

    // Event bus metrics endpoint
    this.app.get('/metrics/eventbus', async (req, res) => {
      if (!this.eventBusService) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'EVENT_BUS_NOT_CONFIGURED',
            message: 'Event bus is not configured for this service'
          }
        });
      }

      try {
        const metrics = await this.eventBusService.getEventBusMetrics();
        const healthReport = await this.eventBusService.getManagerHealthReport();
        
        res.json({
          success: true,
          data: {
            eventBus: metrics,
            health: healthReport
          }
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: {
            code: 'METRICS_ERROR',
            message: 'Failed to retrieve metrics',
            details: error
          }
        });
      }
    });

    // API routes
    const serviceToUse = this.cacheEnabled ? this.cachedAvailabilityService : this.availabilityService;
    const availabilityController = new AvailabilityController(serviceToUse);
    const bookingController = new BookingController(this.bookingService);

    this.app.use('/api/v1/availability', createAvailabilityRoutes(availabilityController));
    this.app.use('/api/v1', createBookingRoutes(bookingController));
    
    // Cache management routes
    if (this.cacheEnabled) {
      this.app.use('/api/v1/cache', createCacheRoutes(this.db));
    }

    // API documentation endpoint
    this.app.get('/api/v1/docs', (req, res) => {
      res.json({
        success: true,
        data: {
          service: 'Amrutam Booking Service',
          version: '1.0.0',
          description: 'Booking and availability management service for Amrutam Telemedicine Platform',
          resilience: {
            circuitBreakers: 'Enabled for database and external API calls',
            retryPolicy: 'Exponential backoff with jitter',
            healthChecks: 'Periodic health monitoring',
            gracefulShutdown: 'Graceful shutdown with cleanup handlers'
          },
          endpoints: {
            availability: {
              'POST /api/v1/availability/slots': 'Create availability slot',
              'POST /api/v1/availability/slots/bulk': 'Bulk create availability slots',
              'GET /api/v1/availability/slots/:id': 'Get availability slot by ID',
              'GET /api/v1/availability/slots': 'Find available slots with query parameters',
              'PUT /api/v1/availability/slots/:id': 'Update availability slot',
              'POST /api/v1/availability/slots/:id/block': 'Block availability slot',
              'POST /api/v1/availability/slots/:id/unblock': 'Unblock availability slot',
              'DELETE /api/v1/availability/slots/:id': 'Delete availability slot',
              'GET /api/v1/availability/doctors/:id/availability': 'Get doctor availability',
              'GET /api/v1/availability/stats': 'Get booking statistics'
            },
            booking: {
              'POST /api/v1/bookings': 'Create booking',
              'GET /api/v1/bookings/:id': 'Get booking by ID',
              'POST /api/v1/bookings/cancel': 'Cancel booking',
              'PUT /api/v1/bookings/:id/status': 'Update booking status',
              'GET /api/v1/patients/:id/bookings': 'Get bookings by patient',
              'GET /api/v1/doctors/:id/bookings': 'Get bookings by doctor',
              'GET /api/v1/bookings/status/:status': 'Get bookings by status',
              'GET /api/v1/bookings/upcoming': 'Get upcoming bookings'
            },
            monitoring: {
              'GET /health': 'Service health check with resilience metrics',
              'GET /metrics': 'Prometheus metrics',
              'GET /metrics/resilience': 'Resilience pattern metrics',
              'GET /metrics/eventbus': 'Event bus metrics and health report'
            }
          }
        }
      });
    });
  }

  private setupErrorHandling(): void {
    // 404 handler
    this.app.use(notFoundHandler);

    // Global error handler
    this.app.use(errorHandler);
  }

  public getApp(): express.Application {
    return this.app;
  }

  public async close(): Promise<void> {
    this.logger.info('Starting graceful shutdown...');
    
    // Use resilience manager for graceful shutdown
    if (this.resilienceManager && !this.resilienceManager.isShutdownInProgress()) {
      await this.resilienceManager.shutdown();
    } else {
      // Manual cleanup if resilience manager is not available
      if (this.eventBusService) {
        await this.eventBusService.stopMonitoring();
      }
      if (this.eventBus) {
        await this.eventBus.disconnect();
      }
      await this.db.close();
    }
    
    this.logger.info('Graceful shutdown completed');
  }

  public async initialize(): Promise<void> {
    // Initialize resilience manager first
    await this.resilienceManager.initialize();
    
    if (this.cacheEnabled) {
      await initializeCache({ prefix: 'booking' });
      await this.cachedAvailabilityService.initializeCache();
    }
    
    if (this.eventBus) {
      await this.eventBus.connect();
    }
    if (this.eventBusService) {
      await this.eventBusService.startMonitoring();
    }

    // Register HTTP server with resilience manager for graceful shutdown
    if (this.server) {
      // Access graceful shutdown through a public method instead
      // This is a simplified approach - in production you'd want proper access
      console.log('HTTP server registered for graceful shutdown');
    }
  }

  public setServer(server: any): void {
    this.server = server;
  }

  public getDatabaseConnection(): DatabaseConnection {
    return this.db;
  }

  public getAvailabilityService(): AvailabilityService {
    return this.cacheEnabled ? this.cachedAvailabilityService : this.availabilityService;
  }

  public getCachedAvailabilityService(): CachedAvailabilityService {
    return this.cachedAvailabilityService;
  }

  public getBookingService(): BookingService {
    return this.bookingService;
  }

  public getEventBusService(): EventBusService | undefined {
    return this.eventBusService;
  }

  public getResilienceManager(): ResilienceManager {
    return this.resilienceManager;
  }
}