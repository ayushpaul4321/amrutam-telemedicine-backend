import winston from 'winston';
export interface EventMessage {
    id: string;
    type: string;
    aggregateId: string;
    aggregateType: string;
    data: any;
    metadata: {
        correlationId: string;
        causationId?: string;
        timestamp: string;
        source: string;
        version: string;
        traceId?: string;
        spanId?: string;
        parentSpanId?: string;
        userId?: string;
        sessionId?: string;
        ipAddress?: string;
        userAgent?: string;
        [key: string]: any;
    };
}
export interface EventConsumer {
    consumerGroup: string;
    consumerName: string;
    streamName: string;
    handler: (event: EventMessage) => Promise<void>;
    onError?: (error: Error, event?: EventMessage) => Promise<void>;
}
export interface EventBusConfig {
    redisUrl: string;
    streamPrefix?: string;
    maxRetries?: number;
    retryDelay?: number;
    deadLetterStream?: string;
    logger?: winston.Logger;
    enableTracing?: boolean;
    enableMetrics?: boolean;
    healthCheckInterval?: number;
}
export declare class EventBus {
    private client;
    private publisher;
    private consumers;
    private isRunning;
    private config;
    private logger;
    private metrics;
    private healthCheckTimer?;
    constructor(config: EventBusConfig);
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    publish(streamName: string, eventType: string, aggregateId: string, aggregateType: string, data: any, metadata?: Partial<EventMessage['metadata']>): Promise<string>;
    subscribe(consumer: EventConsumer): Promise<void>;
    startConsumers(): Promise<void>;
    stopConsumers(): Promise<void>;
    private consumeMessages;
    private processMessage;
    private handleFailedMessage;
    private moveToDeadLetterQueue;
    private sleep;
    getStreamInfo(streamName: string): Promise<any>;
    getConsumerGroupInfo(streamName: string): Promise<any>;
    getPendingMessages(streamName: string, consumerGroup: string): Promise<any>;
    getMetrics(): typeof this.metrics;
    getDeadLetterMessages(limit?: number): Promise<any[]>;
    reprocessDeadLetterMessage(messageId: string, targetStream: string): Promise<void>;
    cleanupDeadLetterQueue(olderThanMs?: number): Promise<number>;
    getHealthStatus(): Promise<{
        status: 'healthy' | 'degraded' | 'unhealthy';
        details: {
            redisConnected: boolean;
            consumersRunning: boolean;
            metrics: {
                published: number;
                consumed: number;
                failed: number;
                deadLettered: number;
                lastActivity: Date;
            };
            lastActivity: Date;
            uptime: number;
        };
    }>;
    private generateTraceId;
    private generateSpanId;
    private startHealthCheck;
}
//# sourceMappingURL=event-bus.d.ts.map