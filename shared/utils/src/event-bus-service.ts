import { EventBus, EventMessage } from './event-bus';
import { EventBusManager } from './event-bus-manager';
import winston from 'winston';

export interface EventContext {
  correlationId?: string;
  causationId?: string;
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  userId?: string;
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
  source: string;
}

export interface PublishOptions {
  context?: EventContext;
  metadata?: Record<string, any>;
  retryOnFailure?: boolean;
  maxRetries?: number;
}

export class EventBusService {
  private eventBus: EventBus;
  private manager: EventBusManager;
  private logger: winston.Logger;
  private serviceName: string;

  constructor(
    eventBus: EventBus,
    serviceName: string,
    logger?: winston.Logger
  ) {
    this.eventBus = eventBus;
    this.serviceName = serviceName;
    this.logger = logger || winston.createLogger({
      level: 'info',
      format: winston.format.json(),
      transports: [new winston.transports.Console()]
    });

    this.manager = new EventBusManager({
      eventBus: this.eventBus,
      logger: this.logger
    });
  }

  async publishBookingEvent(
    eventType: string,
    aggregateId: string,
    data: any,
    options: PublishOptions = {}
  ): Promise<string> {
    return this.publishEvent('booking', eventType, aggregateId, 'consultation', data, options);
  }

  async publishUserEvent(
    eventType: string,
    aggregateId: string,
    data: any,
    options: PublishOptions = {}
  ): Promise<string> {
    return this.publishEvent('user', eventType, aggregateId, 'user', data, options);
  }

  async publishAuditEvent(
    eventType: string,
    aggregateId: string,
    data: any,
    options: PublishOptions = {}
  ): Promise<string> {
    return this.publishEvent('audit', eventType, aggregateId, 'audit_log', data, options);
  }

  async publishNotificationEvent(
    eventType: string,
    aggregateId: string,
    data: any,
    options: PublishOptions = {}
  ): Promise<string> {
    return this.publishEvent('notification', eventType, aggregateId, 'notification', data, options);
  }

  async publishConsultationEvent(
    eventType: string,
    aggregateId: string,
    data: any,
    options: PublishOptions = {}
  ): Promise<string> {
    return this.publishEvent('consultation', eventType, aggregateId, 'consultation', data, options);
  }

  async publishPrescriptionEvent(
    eventType: string,
    aggregateId: string,
    data: any,
    options: PublishOptions = {}
  ): Promise<string> {
    return this.publishEvent('prescription', eventType, aggregateId, 'prescription', data, options);
  }

  async publishBillingEvent(
    eventType: string,
    aggregateId: string,
    data: any,
    options: PublishOptions = {}
  ): Promise<string> {
    return this.publishEvent('billing', eventType, aggregateId, 'billing', data, options);
  }

  private async publishEvent(
    streamName: string,
    eventType: string,
    aggregateId: string,
    aggregateType: string,
    data: any,
    options: PublishOptions = {}
  ): Promise<string> {
    const context = options.context || {} as EventContext;
    const metadata = {
      correlationId: context.correlationId,
      causationId: context.causationId,
      traceId: context.traceId,
      spanId: context.spanId,
      parentSpanId: context.parentSpanId,
      userId: context.userId,
      sessionId: context.sessionId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      source: context.source || this.serviceName,
      version: '1.0',
      publishedAt: new Date().toISOString(),
      ...options.metadata
    };

    const maxRetries = options.maxRetries || 3;
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const messageId = await this.eventBus.publish(
          streamName,
          eventType,
          aggregateId,
          aggregateType,
          data,
          metadata
        );

        if (attempt > 1) {
          this.logger.info('Event published successfully after retry', {
            eventType,
            aggregateId,
            attempt,
            messageId,
            correlationId: metadata.correlationId
          });
        }

        return messageId;
      } catch (error) {
        lastError = error as Error;
        
        if (!options.retryOnFailure || attempt === maxRetries) {
          break;
        }

        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000); // Exponential backoff, max 10s
        this.logger.warn('Event publish failed, retrying', {
          eventType,
          aggregateId,
          attempt,
          maxRetries,
          error: error,
          retryDelay: delay,
          correlationId: metadata.correlationId
        });

        await this.sleep(delay);
      }
    }

    this.logger.error('Failed to publish event after all retries', {
      eventType,
      aggregateId,
      maxRetries,
      error: lastError,
      correlationId: metadata.correlationId
    });

    throw lastError;
  }

  async createEventContext(
    parentContext?: Partial<EventContext>,
    additionalContext?: Partial<EventContext>
  ): Promise<EventContext> {
    const baseContext: EventContext = {
      correlationId: parentContext?.correlationId || this.generateId(),
      traceId: parentContext?.traceId || this.generateTraceId(),
      spanId: this.generateSpanId(),
      parentSpanId: parentContext?.spanId,
      source: this.serviceName,
      ...additionalContext
    };

    return baseContext;
  }

  async enrichEventWithContext(
    event: EventMessage,
    additionalContext?: Partial<EventContext>
  ): Promise<EventContext> {
    return {
      correlationId: event.metadata.correlationId,
      causationId: event.id, // Current event becomes the cause of new events
      traceId: event.metadata.traceId,
      parentSpanId: event.metadata.spanId,
      spanId: this.generateSpanId(),
      userId: event.metadata.userId,
      sessionId: event.metadata.sessionId,
      ipAddress: event.metadata.ipAddress,
      userAgent: event.metadata.userAgent,
      source: this.serviceName,
      ...additionalContext
    };
  }

  async getEventBusHealth(): Promise<any> {
    return this.eventBus.getHealthStatus();
  }

  async getEventBusMetrics(): Promise<any> {
    return this.eventBus.getMetrics();
  }

  async getManagerHealthReport(): Promise<any> {
    return this.manager.generateHealthReport();
  }

  async startMonitoring(): Promise<void> {
    await this.manager.startMonitoring();
  }

  async stopMonitoring(): Promise<void> {
    await this.manager.stopMonitoring();
  }

  getEventBus(): EventBus {
    return this.eventBus;
  }

  getManager(): EventBusManager {
    return this.manager;
  }

  private generateId(): string {
    return require('uuid').v4();
  }

  private generateTraceId(): string {
    return require('uuid').v4().replace(/-/g, '');
  }

  private generateSpanId(): string {
    return require('uuid').v4().substring(0, 16).replace(/-/g, '');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}