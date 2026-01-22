import { Request, Response, NextFunction } from 'express';
import winston from 'winston';
import { EventBus } from '@amrutam/utils';
import { v4 as uuidv4 } from 'uuid';

export interface AuditableRequest extends Request {
  auditContext?: {
    actorId: string;
    action: string;
    resource: string;
    resourceId?: string;
    oldValues?: any;
    newValues?: any;
  };
}

export class AuditMiddleware {
  private eventBus: EventBus;
  private logger: winston.Logger;
  private serviceName: string;

  constructor(eventBus: EventBus, serviceName: string, logger: winston.Logger) {
    this.eventBus = eventBus;
    this.serviceName = serviceName;
    this.logger = logger;
  }

  /**
   * Middleware to capture audit context from request
   */
  captureAuditContext(
    action: string,
    resource: string,
    getResourceId?: (req: Request) => string,
    getActorId?: (req: Request) => string
  ) {
    return (req: AuditableRequest, res: Response, next: NextFunction) => {
      const actorId = getActorId ? getActorId(req) : req.headers['x-user-id'] as string || 'system';
      const resourceId = getResourceId ? getResourceId(req) : req.params.id;

      req.auditContext = {
        actorId,
        action,
        resource,
        resourceId
      };

      next();
    };
  }

  /**
   * Middleware to log audit events after successful operations
   */
  logAuditEvent() {
    return async (req: AuditableRequest, res: Response, next: NextFunction) => {
      const originalSend = res.send;
      const originalJson = res.json;

      // Capture response data
      res.send = function(data: any) {
        if (req.auditContext && res.statusCode >= 200 && res.statusCode < 300) {
          // Only log successful operations
          req.auditContext.newValues = typeof data === 'string' ? JSON.parse(data) : data;
        }
        return originalSend.call(this, data);
      };

      res.json = function(data: any) {
        if (req.auditContext && res.statusCode >= 200 && res.statusCode < 300) {
          // Only log successful operations
          req.auditContext.newValues = data;
        }
        return originalJson.call(this, data);
      };

      // Override res.end to publish audit event
      const originalEnd = res.end;
      const self = this;
      const logger = this.logger;
      
      res.end = function(chunk?: any, encoding?: any, cb?: () => void) {
        if (req.auditContext && res.statusCode >= 200 && res.statusCode < 300) {
          // Publish audit event asynchronously without blocking response
          publishAuditEvent(req, res).catch((error) => {
            // Log error but don't fail the request
            logger.error('Failed to publish audit event', {
              error: error instanceof Error ? error.message : error,
              auditContext: req.auditContext,
              correlationId: req.headers['x-correlation-id']
            });
          });
        }
        return originalEnd.call(this, chunk, encoding, cb);
      };

      next();
    };

    const publishAuditEvent = async (req: AuditableRequest, res: Response) => {
      if (!req.auditContext) return;

      const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
      const eventId = uuidv4();

      const auditEvent = {
        id: eventId,
        type: 'AUDIT_LOG_REQUESTED',
        aggregateType: req.auditContext.resource,
        aggregateId: req.auditContext.resourceId || 'unknown',
        data: {
          actorId: req.auditContext.actorId,
          action: req.auditContext.action,
          resource: req.auditContext.resource,
          resourceId: req.auditContext.resourceId,
          oldValues: req.auditContext.oldValues,
          newValues: req.auditContext.newValues,
          httpMethod: req.method,
          httpPath: req.path,
          httpStatusCode: res.statusCode
        },
        metadata: {
          correlationId,
          source: this.serviceName,
          timestamp: new Date().toISOString(),
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
          sessionId: req.headers['x-session-id'] as string
        }
      };

      await this.eventBus.publish('audit', auditEvent.type, auditEvent.aggregateId, auditEvent.aggregateType, auditEvent.data, auditEvent.metadata);

      this.logger.info('Audit event published', {
        eventId,
        correlationId,
        action: req.auditContext.action,
        resource: req.auditContext.resource,
        actorId: req.auditContext.actorId
      });
    };
  }

  /**
   * Middleware to capture old values before modification operations
   */
  captureOldValues(getOldValues: (req: Request) => Promise<any>) {
    return async (req: AuditableRequest, res: Response, next: NextFunction) => {
      if (req.auditContext && (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE')) {
        try {
          req.auditContext.oldValues = await getOldValues(req);
        } catch (error) {
          this.logger.warn('Failed to capture old values for audit', {
            error: error instanceof Error ? error.message : error,
            correlationId: req.headers['x-correlation-id']
          });
        }
      }
      next();
    };
  }
}

/**
 * Helper function to create audit middleware for common CRUD operations
 */
export function createCrudAuditMiddleware(
  eventBus: EventBus,
  serviceName: string,
  logger: winston.Logger,
  resource: string,
  getActorId?: (req: Request) => string,
  getResourceId?: (req: Request) => string,
  getOldValues?: (req: Request) => Promise<any>
) {
  const auditMiddleware = new AuditMiddleware(eventBus, serviceName, logger);

  return {
    create: [
      auditMiddleware.captureAuditContext('CREATE', resource, getResourceId, getActorId),
      auditMiddleware.logAuditEvent()
    ],
    read: [
      auditMiddleware.captureAuditContext('READ', resource, getResourceId, getActorId),
      auditMiddleware.logAuditEvent()
    ],
    update: [
      auditMiddleware.captureAuditContext('UPDATE', resource, getResourceId, getActorId),
      ...(getOldValues ? [auditMiddleware.captureOldValues(getOldValues)] : []),
      auditMiddleware.logAuditEvent()
    ],
    delete: [
      auditMiddleware.captureAuditContext('DELETE', resource, getResourceId, getActorId),
      ...(getOldValues ? [auditMiddleware.captureOldValues(getOldValues)] : []),
      auditMiddleware.logAuditEvent()
    ]
  };
}