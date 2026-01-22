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
export declare class EventBusService {
    private eventBus;
    private manager;
    private logger;
    private serviceName;
    constructor(eventBus: EventBus, serviceName: string, logger?: winston.Logger);
    publishBookingEvent(eventType: string, aggregateId: string, data: any, options?: PublishOptions): Promise<string>;
    publishUserEvent(eventType: string, aggregateId: string, data: any, options?: PublishOptions): Promise<string>;
    publishAuditEvent(eventType: string, aggregateId: string, data: any, options?: PublishOptions): Promise<string>;
    publishNotificationEvent(eventType: string, aggregateId: string, data: any, options?: PublishOptions): Promise<string>;
    publishConsultationEvent(eventType: string, aggregateId: string, data: any, options?: PublishOptions): Promise<string>;
    publishPrescriptionEvent(eventType: string, aggregateId: string, data: any, options?: PublishOptions): Promise<string>;
    publishBillingEvent(eventType: string, aggregateId: string, data: any, options?: PublishOptions): Promise<string>;
    private publishEvent;
    createEventContext(parentContext?: Partial<EventContext>, additionalContext?: Partial<EventContext>): Promise<EventContext>;
    enrichEventWithContext(event: EventMessage, additionalContext?: Partial<EventContext>): Promise<EventContext>;
    getEventBusHealth(): Promise<any>;
    getEventBusMetrics(): Promise<any>;
    getManagerHealthReport(): Promise<any>;
    startMonitoring(): Promise<void>;
    stopMonitoring(): Promise<void>;
    getEventBus(): EventBus;
    getManager(): EventBusManager;
    private generateId;
    private generateTraceId;
    private generateSpanId;
    private sleep;
}
//# sourceMappingURL=event-bus-service.d.ts.map