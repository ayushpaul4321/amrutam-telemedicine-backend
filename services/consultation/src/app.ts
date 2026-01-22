import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { DatabaseConnection, EventBus, EventBusService } from '@amrutam/utils';
import { DatabaseConfig } from '@amrutam/types';
import { 
  initializeTracing, 
  createLogger, 
  correlationIdMiddleware, 
  metricsMiddleware,
  prometheusRegister,
  updateHealthMetrics,
  trackBusinessMetric
} from '@amrutam/utils';

import { PHIEncryptionService } from './services/phi-encryption.service';
import { ConsultationService } from './services/consultation.service';
import { PrescriptionService } from './services/prescription.service';
import { ConsultationRepository } from './repositories/consultation.repository';
import { PrescriptionRepository } from './repositories/prescription.repository';
import { ConsultationController } from './controllers/consultation.controller';
import { PrescriptionController } from './controllers/prescription.controller';
import { createConsultationRoutes } from './routes/consultation.routes';
import { createPrescriptionRoutes } from './routes/prescription.routes';
import { 
  errorHandler, 
  notFoundHandler, 
  correlationIdMiddleware,
  authMiddleware,
  requestLoggingMiddleware
} from './middleware/error.middleware';

export class ConsultationApp {
  private app: express.Application;
  private db: DatabaseConnection;
  private eventBus?: EventBus;
  private eventBusService?: EventBusService;
  private phiEncryption: PHIEncryptionService;
  private consultationService: ConsultationService;
  private prescriptionService: PrescriptionService;
  private logger: winston.Logger;

  constructor(
    dbConfig: DatabaseConfig, 
    phiEncryptionKey: string,
    eventBusConfig?: { redisUrl: string }
  ) {
    this.app = express();
    this.db = DatabaseConnection.getInstance(dbConfig);
    
    // Initialize tracing and logger
    const sdk = initializeTracing('consultation-service');
    this.logger = createLogger('consultation-service');
    
    // Initialize PHI encryption service
    this.phiEncryption = new PHIEncryptionService(phiEncryptionKey);
    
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
        'consultation-service',
        this.logger
      );
    }
    
    // Initialize repositories
    const consultationRepository = new ConsultationRepository(this.db, this.phiEncryption);
    const prescriptionRepository = new PrescriptionRepository(this.db, this.phiEncryption);
    
    // Initialize services
    this.consultationService = new ConsultationService(
      consultationRepository,
      prescriptionRepository,
      this.eventBusService,
      this.logger
    );
    
    this.prescriptionService = new PrescriptionService(
      prescriptionRepository,
      consultationRepository,
      this.eventBusService,
      this.logger
    );
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    // Observability middleware
    this.app.use(correlationIdMiddleware());
    this.app.use(metricsMiddleware('consultation-service'));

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
    this.app.use(requestLoggingMiddleware);
  }

  private setupRoutes(): void {
    // Health check endpoint
    this.app.get('/health', async (req, res) => {
      try {
        // Check database connectivity
        await this.db.query('SELECT 1');
        
        const healthData: any = {
          service: 'consultation-service',
          status: 'healthy',
          timestamp: new Date().toISOString(),
          version: process.env.npm_package_version || '1.0.0',
          database: this.db.poolInfo,
          phiEncryption: this.phiEncryption.getMetadata(),
          checks: {
            database: 'healthy'
          }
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

        updateHealthMetrics('consultation-service', true);

        res.json({
          success: true,
          data: healthData
        });
      } catch (error) {
        updateHealthMetrics('consultation-service', false);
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

    // API routes with authentication
    const consultationController = new ConsultationController(this.consultationService);
    const prescriptionController = new PrescriptionController(this.prescriptionService);

    this.app.use('/api/v1', authMiddleware, createConsultationRoutes(consultationController));
    this.app.use('/api/v1', authMiddleware, createPrescriptionRoutes(prescriptionController));

    // API documentation endpoint
    this.app.get('/api/v1/docs', (req, res) => {
      res.json({
        success: true,
        data: {
          service: 'Amrutam Consultation Service',
          version: '1.0.0',
          description: 'Consultation and prescription management service for Amrutam Telemedicine Platform',
          endpoints: {
            consultations: {
              'POST /api/v1/consultations': 'Create consultation',
              'GET /api/v1/consultations/:id': 'Get consultation by ID',
              'PUT /api/v1/consultations/:id': 'Update consultation',
              'POST /api/v1/consultations/complete': 'Complete consultation with prescriptions',
              'POST /api/v1/consultations/:id/cancel': 'Cancel consultation',
              'GET /api/v1/consultations': 'Find consultations with query parameters',
              'GET /api/v1/patients/:userId/consultations': 'Get consultations by patient',
              'GET /api/v1/doctors/:userId/consultations': 'Get consultations by doctor'
            },
            prescriptions: {
              'POST /api/v1/prescriptions': 'Create prescription',
              'GET /api/v1/prescriptions/:id': 'Get prescription by ID',
              'PUT /api/v1/prescriptions/:id': 'Update prescription',
              'DELETE /api/v1/prescriptions/:id': 'Delete prescription',
              'GET /api/v1/prescriptions': 'Find prescriptions with query parameters',
              'GET /api/v1/consultations/:id/prescriptions': 'Get prescriptions by consultation',
              'GET /api/v1/patients/:userId/prescriptions': 'Get prescriptions by patient',
              'GET /api/v1/doctors/:userId/prescriptions': 'Get prescriptions by doctor'
            },
            monitoring: {
              'GET /health': 'Service health check',
              'GET /metrics': 'Event bus metrics and health report'
            }
          },
          authentication: {
            type: 'Bearer Token',
            header: 'Authorization: Bearer <jwt_token>',
            roles: ['PATIENT', 'DOCTOR', 'ADMIN']
          },
          features: {
            phiEncryption: 'AES-256-GCM encryption for medical data',
            eventBus: 'Asynchronous event publishing for billing and notifications',
            auditTrail: 'Comprehensive audit logging for compliance',
            roleBasedAccess: 'Role-based authorization for data access'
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

  public getConsultationService(): ConsultationService {
    return this.consultationService;
  }

  public getPrescriptionService(): PrescriptionService {
    return this.prescriptionService;
  }

  public getEventBusService(): EventBusService | undefined {
    return this.eventBusService;
  }

  public getPHIEncryptionService(): PHIEncryptionService {
    return this.phiEncryption;
  }
}