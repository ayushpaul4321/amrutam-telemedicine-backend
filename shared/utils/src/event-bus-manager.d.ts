import { EventBus } from './event-bus';
import winston from 'winston';
export interface EventBusManagerConfig {
    eventBus: EventBus;
    logger?: winston.Logger;
    monitoringInterval?: number;
    alertThresholds?: {
        maxPendingMessages?: number;
        maxDeadLetterMessages?: number;
        maxFailureRate?: number;
        maxProcessingTime?: number;
    };
}
export interface StreamMetrics {
    streamName: string;
    totalMessages: number;
    pendingMessages: number;
    consumerGroups: number;
    lastActivity: Date;
    averageProcessingTime?: number;
}
export interface ConsumerMetrics {
    consumerGroup: string;
    consumerName: string;
    streamName: string;
    pendingMessages: number;
    processedMessages: number;
    failedMessages: number;
    lastActivity: Date;
}
export declare class EventBusManager {
    private eventBus;
    private logger;
    private config;
    private monitoringTimer?;
    private isMonitoring;
    constructor(config: EventBusManagerConfig);
    startMonitoring(): Promise<void>;
    stopMonitoring(): Promise<void>;
    getStreamMetrics(streamNames: string[]): Promise<StreamMetrics[]>;
    getConsumerMetrics(streamName: string): Promise<ConsumerMetrics[]>;
    getDeadLetterQueueStatus(): Promise<{
        messageCount: number;
        oldestMessage?: Date;
        newestMessage?: Date;
        messages: any[];
    }>;
    reprocessFailedMessages(streamName: string, consumerGroup: string, messageIds?: string[]): Promise<{
        reprocessed: number;
        failed: number;
        errors: string[];
    }>;
    cleanupOldMessages(streamName: string, olderThanMs?: number): Promise<number>;
    generateHealthReport(): Promise<{
        overall: 'healthy' | 'degraded' | 'unhealthy';
        eventBus: any;
        streams: StreamMetrics[];
        deadLetterQueue: any;
        alerts: string[];
        timestamp: Date;
    }>;
    private performHealthCheck;
}
//# sourceMappingURL=event-bus-manager.d.ts.map