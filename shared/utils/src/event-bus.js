"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventBus = void 0;
const redis_1 = require("redis");
const uuid_1 = require("uuid");
const winston_1 = __importDefault(require("winston"));
class EventBus {
    constructor(config) {
        this.consumers = new Map();
        this.isRunning = false;
        this.config = {
            streamPrefix: 'events',
            maxRetries: 3,
            retryDelay: 1000,
            deadLetterStream: 'dead-letter-queue',
            enableTracing: true,
            enableMetrics: true,
            healthCheckInterval: 30000, // 30 seconds
            logger: winston_1.default.createLogger({
                level: 'info',
                format: winston_1.default.format.json(),
                transports: [new winston_1.default.transports.Console()]
            }),
            ...config
        };
        this.logger = this.config.logger;
        this.metrics = {
            published: 0,
            consumed: 0,
            failed: 0,
            deadLettered: 0,
            lastActivity: new Date()
        };
        // Create Redis clients
        this.client = (0, redis_1.createClient)({ url: config.redisUrl });
        this.publisher = (0, redis_1.createClient)({ url: config.redisUrl });
        // Set up error handlers
        this.client.on('error', (err) => {
            this.logger.error('Redis client error:', err);
        });
        this.publisher.on('error', (err) => {
            this.logger.error('Redis publisher error:', err);
        });
        // Set up connection event handlers
        this.client.on('connect', () => {
            this.logger.info('Redis client connected');
        });
        this.client.on('disconnect', () => {
            this.logger.warn('Redis client disconnected');
        });
        this.publisher.on('connect', () => {
            this.logger.info('Redis publisher connected');
        });
        this.publisher.on('disconnect', () => {
            this.logger.warn('Redis publisher disconnected');
        });
    }
    async connect() {
        try {
            await Promise.all([
                this.client.connect(),
                this.publisher.connect()
            ]);
            this.logger.info('Event bus connected to Redis');
            // Start health check if enabled
            if (this.config.enableMetrics && this.config.healthCheckInterval > 0) {
                this.startHealthCheck();
            }
        }
        catch (error) {
            this.logger.error('Failed to connect to Redis:', error);
            throw error;
        }
    }
    async disconnect() {
        this.isRunning = false;
        // Stop health check
        if (this.healthCheckTimer) {
            clearInterval(this.healthCheckTimer);
            this.healthCheckTimer = undefined;
        }
        try {
            await Promise.all([
                this.client.disconnect(),
                this.publisher.disconnect()
            ]);
            this.logger.info('Event bus disconnected from Redis');
        }
        catch (error) {
            this.logger.error('Error disconnecting from Redis:', error);
            throw error;
        }
    }
    async publish(streamName, eventType, aggregateId, aggregateType, data, metadata = {}) {
        const event = {
            id: (0, uuid_1.v4)(),
            type: eventType,
            aggregateId,
            aggregateType,
            data,
            metadata: {
                correlationId: metadata.correlationId || (0, uuid_1.v4)(),
                causationId: metadata.causationId,
                timestamp: new Date().toISOString(),
                source: metadata.source || 'unknown',
                version: metadata.version || '1.0',
                traceId: metadata.traceId || this.generateTraceId(),
                spanId: metadata.spanId || this.generateSpanId(),
                parentSpanId: metadata.parentSpanId,
                userId: metadata.userId,
                sessionId: metadata.sessionId,
                ipAddress: metadata.ipAddress,
                userAgent: metadata.userAgent,
                ...metadata
            }
        };
        try {
            const fullStreamName = `${this.config.streamPrefix}:${streamName}`;
            // Add event to Redis Stream
            const messageId = await this.publisher.xAdd(fullStreamName, '*', // Auto-generate ID
            {
                id: event.id,
                type: event.type,
                aggregateId: event.aggregateId,
                aggregateType: event.aggregateType,
                data: JSON.stringify(event.data),
                metadata: JSON.stringify(event.metadata)
            });
            // Update metrics
            if (this.config.enableMetrics) {
                this.metrics.published++;
                this.metrics.lastActivity = new Date();
            }
            this.logger.info('Event published', {
                eventId: event.id,
                eventType: event.type,
                streamName: fullStreamName,
                messageId,
                correlationId: event.metadata.correlationId,
                traceId: event.metadata.traceId,
                spanId: event.metadata.spanId
            });
            return messageId;
        }
        catch (error) {
            this.logger.error('Failed to publish event:', {
                error,
                eventId: event.id,
                eventType: event.type,
                streamName,
                correlationId: event.metadata.correlationId,
                traceId: event.metadata.traceId
            });
            throw error;
        }
    }
    async subscribe(consumer) {
        const consumerKey = `${consumer.consumerGroup}:${consumer.consumerName}`;
        if (this.consumers.has(consumerKey)) {
            throw new Error(`Consumer ${consumerKey} is already registered`);
        }
        this.consumers.set(consumerKey, consumer);
        const fullStreamName = `${this.config.streamPrefix}:${consumer.streamName}`;
        try {
            // Create consumer group if it doesn't exist
            try {
                await this.client.xGroupCreate(fullStreamName, consumer.consumerGroup, '0', // Start from beginning
                { MKSTREAM: true });
                this.logger.info(`Created consumer group: ${consumer.consumerGroup} for stream: ${fullStreamName}`);
            }
            catch (error) {
                // Ignore error if group already exists
                if (!error.message.includes('BUSYGROUP')) {
                    throw error;
                }
            }
            this.logger.info('Consumer subscribed', {
                consumerGroup: consumer.consumerGroup,
                consumerName: consumer.consumerName,
                streamName: fullStreamName
            });
        }
        catch (error) {
            this.logger.error('Failed to subscribe consumer:', {
                error,
                consumerGroup: consumer.consumerGroup,
                consumerName: consumer.consumerName,
                streamName: fullStreamName
            });
            throw error;
        }
    }
    async startConsumers() {
        if (this.isRunning) {
            return;
        }
        this.isRunning = true;
        this.logger.info('Starting event consumers');
        // Start consuming for each registered consumer
        for (const consumer of this.consumers.values()) {
            this.consumeMessages(consumer).catch((error) => {
                this.logger.error('Consumer error:', {
                    error,
                    consumerGroup: consumer.consumerGroup,
                    consumerName: consumer.consumerName
                });
            });
        }
    }
    async stopConsumers() {
        this.isRunning = false;
        this.logger.info('Stopping event consumers');
    }
    async consumeMessages(consumer) {
        const fullStreamName = `${this.config.streamPrefix}:${consumer.streamName}`;
        while (this.isRunning) {
            try {
                // Read messages from the consumer group
                const messages = await this.client.xReadGroup(consumer.consumerGroup, consumer.consumerName, [
                    {
                        key: fullStreamName,
                        id: '>' // Only new messages
                    }
                ], {
                    COUNT: 10, // Process up to 10 messages at a time
                    BLOCK: 1000 // Block for 1 second if no messages
                });
                if (messages && messages.length > 0) {
                    for (const stream of messages) {
                        for (const message of stream.messages) {
                            await this.processMessage(consumer, fullStreamName, message);
                        }
                    }
                }
            }
            catch (error) {
                this.logger.error('Error reading messages:', {
                    error,
                    consumerGroup: consumer.consumerGroup,
                    consumerName: consumer.consumerName,
                    streamName: fullStreamName
                });
                // Wait before retrying
                await this.sleep(this.config.retryDelay);
            }
        }
    }
    async processMessage(consumer, streamName, message) {
        const messageId = message.id;
        let event;
        try {
            // Parse the event message
            event = {
                id: message.message.id,
                type: message.message.type,
                aggregateId: message.message.aggregateId,
                aggregateType: message.message.aggregateType,
                data: JSON.parse(message.message.data),
                metadata: JSON.parse(message.message.metadata)
            };
            this.logger.debug('Processing event', {
                eventId: event.id,
                eventType: event.type,
                messageId,
                consumerGroup: consumer.consumerGroup,
                correlationId: event.metadata.correlationId,
                traceId: event.metadata.traceId,
                spanId: event.metadata.spanId
            });
            // Process the event with tracing context
            const startTime = Date.now();
            await consumer.handler(event);
            const processingTime = Date.now() - startTime;
            // Acknowledge the message
            await this.client.xAck(streamName, consumer.consumerGroup, messageId);
            // Update metrics
            if (this.config.enableMetrics) {
                this.metrics.consumed++;
                this.metrics.lastActivity = new Date();
            }
            this.logger.debug('Event processed successfully', {
                eventId: event.id,
                eventType: event.type,
                messageId,
                processingTime,
                correlationId: event.metadata.correlationId,
                traceId: event.metadata.traceId
            });
        }
        catch (error) {
            // Update metrics
            if (this.config.enableMetrics) {
                this.metrics.failed++;
            }
            this.logger.error('Error processing event:', {
                error,
                eventId: event?.id,
                eventType: event?.type,
                messageId,
                consumerGroup: consumer.consumerGroup,
                correlationId: event?.metadata.correlationId,
                traceId: event?.metadata.traceId
            });
            // Handle error with consumer's error handler
            if (consumer.onError) {
                try {
                    await consumer.onError(error, event);
                }
                catch (handlerError) {
                    this.logger.error('Error in consumer error handler:', {
                        handlerError,
                        originalError: error,
                        eventId: event?.id,
                        traceId: event?.metadata.traceId
                    });
                }
            }
            // Move to dead letter queue after max retries
            await this.handleFailedMessage(streamName, consumer, messageId, event, error);
        }
    }
    async handleFailedMessage(streamName, consumer, messageId, event, error) {
        try {
            // Get message info to check delivery count
            const pendingMessages = await this.client.xPending(streamName, consumer.consumerGroup);
            const deliveryCount = pendingMessages.pending || 0;
            if (deliveryCount >= this.config.maxRetries) {
                // Move to dead letter queue
                await this.moveToDeadLetterQueue(event, error, {
                    streamName,
                    consumerGroup: consumer.consumerGroup,
                    messageId,
                    deliveryCount
                });
                // Acknowledge the message to remove it from pending
                await this.client.xAck(streamName, consumer.consumerGroup, messageId);
                this.logger.warn('Message moved to dead letter queue', {
                    eventId: event?.id,
                    messageId,
                    deliveryCount,
                    correlationId: event?.metadata.correlationId
                });
            }
            else {
                this.logger.info('Message will be retried', {
                    eventId: event?.id,
                    messageId,
                    deliveryCount,
                    maxRetries: this.config.maxRetries
                });
            }
        }
        catch (dlqError) {
            this.logger.error('Failed to handle failed message:', {
                dlqError,
                originalError: error,
                eventId: event?.id,
                messageId
            });
        }
    }
    async moveToDeadLetterQueue(event, error, context) {
        const deadLetterEvent = {
            originalEvent: event,
            error: {
                message: error.message,
                stack: error.stack,
                name: error.name
            },
            context,
            timestamp: new Date().toISOString(),
            deadLetteredAt: new Date().toISOString(),
            retryCount: context.deliveryCount
        };
        await this.publisher.xAdd(`${this.config.streamPrefix}:${this.config.deadLetterStream}`, '*', {
            data: JSON.stringify(deadLetterEvent),
            eventId: event?.id || 'unknown',
            eventType: event?.type || 'unknown',
            correlationId: event?.metadata.correlationId || 'unknown',
            traceId: event?.metadata.traceId || 'unknown'
        });
        // Update metrics
        if (this.config.enableMetrics) {
            this.metrics.deadLettered++;
        }
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    // Utility methods for monitoring and management
    async getStreamInfo(streamName) {
        const fullStreamName = `${this.config.streamPrefix}:${streamName}`;
        try {
            return await this.client.xInfoStream(fullStreamName);
        }
        catch (error) {
            this.logger.error('Failed to get stream info:', { error, streamName: fullStreamName });
            throw error;
        }
    }
    async getConsumerGroupInfo(streamName) {
        const fullStreamName = `${this.config.streamPrefix}:${streamName}`;
        try {
            return await this.client.xInfoGroups(fullStreamName);
        }
        catch (error) {
            this.logger.error('Failed to get consumer group info:', { error, streamName: fullStreamName });
            throw error;
        }
    }
    async getPendingMessages(streamName, consumerGroup) {
        const fullStreamName = `${this.config.streamPrefix}:${streamName}`;
        try {
            return await this.client.xPending(fullStreamName, consumerGroup);
        }
        catch (error) {
            this.logger.error('Failed to get pending messages:', {
                error,
                streamName: fullStreamName,
                consumerGroup
            });
            throw error;
        }
    }
    // New utility methods for enhanced functionality
    getMetrics() {
        return { ...this.metrics };
    }
    async getDeadLetterMessages(limit = 100) {
        const deadLetterStreamName = `${this.config.streamPrefix}:${this.config.deadLetterStream}`;
        try {
            const messages = await this.client.xRange(deadLetterStreamName, '-', '+', { COUNT: limit });
            return messages.map(msg => ({
                id: msg.id,
                timestamp: msg.id.split('-')[0],
                data: JSON.parse(msg.message.data),
                eventId: msg.message.eventId,
                eventType: msg.message.eventType,
                correlationId: msg.message.correlationId,
                traceId: msg.message.traceId
            }));
        }
        catch (error) {
            this.logger.error('Failed to get dead letter messages:', { error });
            throw error;
        }
    }
    async reprocessDeadLetterMessage(messageId, targetStream) {
        const deadLetterStreamName = `${this.config.streamPrefix}:${this.config.deadLetterStream}`;
        try {
            // Get the dead letter message
            const messages = await this.client.xRange(deadLetterStreamName, messageId, messageId);
            if (messages.length === 0) {
                throw new Error(`Dead letter message ${messageId} not found`);
            }
            const message = messages[0];
            const deadLetterData = JSON.parse(message.message.data);
            const originalEvent = deadLetterData.originalEvent;
            if (!originalEvent) {
                throw new Error('Original event not found in dead letter message');
            }
            // Republish the original event
            await this.publish(targetStream, originalEvent.type, originalEvent.aggregateId, originalEvent.aggregateType, originalEvent.data, {
                ...originalEvent.metadata,
                reprocessedAt: new Date().toISOString(),
                reprocessedFrom: messageId
            });
            // Remove from dead letter queue
            await this.client.xDel(deadLetterStreamName, messageId);
            this.logger.info('Dead letter message reprocessed', {
                messageId,
                eventId: originalEvent.id,
                eventType: originalEvent.type,
                targetStream,
                correlationId: originalEvent.metadata.correlationId
            });
        }
        catch (error) {
            this.logger.error('Failed to reprocess dead letter message:', {
                error,
                messageId,
                targetStream
            });
            throw error;
        }
    }
    async cleanupDeadLetterQueue(olderThanMs = 7 * 24 * 60 * 60 * 1000) {
        const deadLetterStreamName = `${this.config.streamPrefix}:${this.config.deadLetterStream}`;
        const cutoffTime = Date.now() - olderThanMs;
        try {
            const messages = await this.client.xRange(deadLetterStreamName, '-', '+');
            const messagesToDelete = [];
            for (const message of messages) {
                const messageTime = parseInt(message.id.split('-')[0]);
                if (messageTime < cutoffTime) {
                    messagesToDelete.push(message.id);
                }
            }
            if (messagesToDelete.length > 0) {
                await this.client.xDel(deadLetterStreamName, messagesToDelete);
            }
            this.logger.info('Dead letter queue cleanup completed', {
                deletedCount: messagesToDelete.length,
                cutoffTime: new Date(cutoffTime).toISOString()
            });
            return messagesToDelete.length;
        }
        catch (error) {
            this.logger.error('Failed to cleanup dead letter queue:', { error });
            throw error;
        }
    }
    async getHealthStatus() {
        const redisConnected = this.client.isReady && this.publisher.isReady;
        const consumersRunning = this.isRunning;
        const timeSinceLastActivity = Date.now() - this.metrics.lastActivity.getTime();
        let status = 'healthy';
        if (!redisConnected) {
            status = 'unhealthy';
        }
        else if (!consumersRunning || timeSinceLastActivity > 5 * 60 * 1000) { // 5 minutes
            status = 'degraded';
        }
        return {
            status,
            details: {
                redisConnected,
                consumersRunning,
                metrics: this.getMetrics(),
                lastActivity: this.metrics.lastActivity,
                uptime: process.uptime()
            }
        };
    }
    generateTraceId() {
        return (0, uuid_1.v4)().replace(/-/g, '');
    }
    generateSpanId() {
        return (0, uuid_1.v4)().substring(0, 16).replace(/-/g, '');
    }
    startHealthCheck() {
        this.healthCheckTimer = setInterval(async () => {
            try {
                const health = await this.getHealthStatus();
                this.logger.debug('Event bus health check', health);
                if (health.status === 'unhealthy') {
                    this.logger.error('Event bus is unhealthy', health.details);
                }
                else if (health.status === 'degraded') {
                    this.logger.warn('Event bus is degraded', health.details);
                }
            }
            catch (error) {
                this.logger.error('Health check failed:', error);
            }
        }, this.config.healthCheckInterval);
    }
}
exports.EventBus = EventBus;
//# sourceMappingURL=event-bus.js.map