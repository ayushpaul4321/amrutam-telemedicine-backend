import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { DatabaseConnection, EventBus, EventBusService } from '@amrutam/utils';
import { DatabaseConfig } from '@amrutam/types';
import winston from 'winston';

import { AvailabilityService } from './services/availability.service';
import { BookingService } from './services/booking.service';
import { AvailabilityController } from './controllers/availability.controller';
import { BookingController } from './controllers/booking.controller';
import { createAvailabilityRoutes } from './routes/availability.routes';
import { createBookingRoutes } from './routes/booking.routes';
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
  private bookingService: BookingService;
  private logger: winston.Logger;

  constructor(dbConfig: DatabaseConfig, eventBusConfig?: { redisUrl: string }) {
    this.app = express();
    this.db = DatabaseConnection.getInstance(dbConfig);
    
    // Initialize logger
    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'logs/booking-service.log' })
      ]
    });
    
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
    
    this.availabilityService = new AvailabilityService(this.db);
    this.bookingService = new BookingService(this.db, this.eventBusService);
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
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
      const correlationId = req.headers['x-correlation-id'];
      console.log(`[${correlationId}] ${req.method} ${req.path}`, {
        query: req.query,
        body: req.method !== 'GET' ? req.body : undefined,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });
      next();
    });
  }

  private setupRoutes(): void {
    // Health check endpoint
    this.app.get('/health', async (req, res) => {
      const healthData: any = {
        service: 'booking-service',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || '1.0.0',
        database: this.db.poolInfo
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

      res.json({
        success: true,
        data: healthData
      });
    });

    // Event bus metrics endpoint
    this.app.get('/metrics', async (req, res) => {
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
    const availabilityController = new AvailabilityController(this.availabilityService);
    const bookingController = new BookingController(this.bookingService);

    this.app.use('/api/v1/availability', createAvailabilityRoutes(availabilityController));
    this.app.use('/api/v1', createBookingRoutes(bookingController));

    // API documentation endpoint
    this.app.get('/api/v1/docs', (req, res) => {
      res.json({
        success: true,
        data: {
          service: 'Amrutam Booking Service',
          version: '1.0.0',
          description: 'Booking and availability management service for Amrutam Telemedicine Platform',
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
              'GET /health': 'Service health check',
              'GET /metrics': 'Event bus metrics and health report'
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
    if (this.eventBusService) {
      await this.eventBusService.stopMonitoring();
    }
    if (this.eventBus) {
      await this.eventBus.disconnect();
    }
    await this.db.close();
  }

  public async initialize(): Promise<void> {
    if (this.eventBus) {
      await this.eventBus.connect();
    }
    if (this.eventBusService) {
      await this.eventBusService.startMonitoring();
    }
  }

  public getDatabaseConnection(): DatabaseConnection {
    return this.db;
  }

  public getAvailabilityService(): AvailabilityService {
    return this.availabilityService;
  }

  public getBookingService(): BookingService {
    return this.bookingService;
  }

  public getEventBusService(): EventBusService | undefined {
    return this.eventBusService;
  }
}