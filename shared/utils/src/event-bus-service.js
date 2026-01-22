"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventBusService = void 0;
const event_bus_manager_1 = require("./event-bus-manager");
const winston_1 = __importDefault(require("winston"));
class EventBusService {
    constructor(eventBus, serviceName, logger) {
        this.eventBus = eventBus;
        this.serviceName = serviceName;
        this.logger = logger || winston_1.default.createLogger({
            level: 'info',
            format: winston_1.default.format.json(),
            transports: [new winston_1.default.transports.Console()]
        });
        this.manager = new event_bus_manager_1.EventBusManager({
            eventBus: this.eventBus,
            logger: this.logger
        });
    }
    async publishBookingEvent(eventType, aggregateId, data, options = {}) {
        return this.publishEvent('booking', eventType, aggregateId, 'consultation', data, options);
    }
    async publishUserEvent(eventType, aggregateId, data, options = {}) {
        return this.publishEvent('user', eventType, aggregateId, 'user', data, options);
    }
    async publishAuditEvent(eventType, aggregateId, data, options = {}) {
        return this.publishEvent('audit', eventType, aggregateId, 'audit_log', data, options);
    }
    async publishNotificationEvent(eventType, aggregateId, data, options = {}) {
        return this.publishEvent('notification', eventType, aggregateId, 'notification', data, options);
    }
    async publishConsultationEvent(eventType, aggregateId, data, options = {}) {
        return this.publishEvent('consultation', eventType, aggregateId, 'consultation', data, options);
    }
    async publishPrescriptionEvent(eventType, aggregateId, data, options = {}) {
        return this.publishEvent('prescription', eventType, aggregateId, 'prescription', data, options);
    }
    async publishBillingEvent(eventType, aggregateId, data, options = {}) {
        return this.publishEvent('billing', eventType, aggregateId, 'billing', data, options);
    }
    async publishEvent(streamName, eventType, aggregateId, aggregateType, data, options = {}) {
        const context = options.context || {};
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
        let lastError;
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                const messageId = await this.eventBus.publish(streamName, eventType, aggregateId, aggregateType, data, metadata);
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
            }
            catch (error) {
                lastError = error;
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
    async createEventContext(parentContext, additionalContext) {
        const baseContext = {
            correlationId: parentContext?.correlationId || this.generateId(),
            traceId: parentContext?.traceId || this.generateTraceId(),
            spanId: this.generateSpanId(),
            parentSpanId: parentContext?.spanId,
            source: this.serviceName,
            ...additionalContext
        };
        return baseContext;
    }
    async enrichEventWithContext(event, additionalContext) {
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
    async getEventBusHealth() {
        return this.eventBus.getHealthStatus();
    }
    async getEventBusMetrics() {
        return this.eventBus.getMetrics();
    }
    async getManagerHealthReport() {
        return this.manager.generateHealthReport();
    }
    async startMonitoring() {
        await this.manager.startMonitoring();
    }
    async stopMonitoring() {
        await this.manager.stopMonitoring();
    }
    getEventBus() {
        return this.eventBus;
    }
    getManager() {
        return this.manager;
    }
    generateId() {
        return require('uuid').v4();
    }
    generateTraceId() {
        return require('uuid').v4().replace(/-/g, '');
    }
    generateSpanId() {
        return require('uuid').v4().substring(0, 16).replace(/-/g, '');
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
exports.EventBusService = EventBusService;
//# sourceMappingURL=event-bus-service.js.map