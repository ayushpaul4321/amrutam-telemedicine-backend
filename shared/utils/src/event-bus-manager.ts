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

export class EventBusManager {
  private eventBus: EventBus;
  private logger: winston.Logger;
  private config: Required<EventBusManagerConfig>;
  private monitoringTimer?: NodeJS.Timeout;
  private isMonitoring = false;

  constructor(config: EventBusManagerConfig) {
    this.eventBus = config.eventBus;
    this.config = {
      logger: winston.createLogger({
        level: 'info',
        format: winston.format.json(),
        transports: [new winston.transports.Console()]
      }),
      monitoringInterval: 60000, // 1 minute
      alertThresholds: {
        maxPendingMessages: 1000,
        maxDeadLetterMessages: 100,
        maxFailureRate: 0.05, // 5%
        maxProcessingTime: 30000 // 30 seconds
      },
      ...config
    };
    this.logger = this.config.logger;
  }

  async startMonitoring(): Promise<void> {
    if (this.isMonitoring) {
      return;
    }

    this.isMonitoring = true;
    this.logger.info('Starting event bus monitoring');

    this.monitoringTimer = setInterval(async () => {
      try {
        await this.performHealthCheck();
      } catch (error) {
        this.logger.error('Error during monitoring health check:', error);
      }
    }, this.config.monitoringInterval);
  }

  async stopMonitoring(): Promise<void> {
    this.isMonitoring = false;
    
    if (this.monitoringTimer) {
      clearInterval(this.monitoringTimer);
      this.monitoringTimer = undefined;
    }

    this.logger.info('Stopped event bus monitoring');
  }

  async getStreamMetrics(streamNames: string[]): Promise<StreamMetrics[]> {
    const metrics: StreamMetrics[] = [];

    for (const streamName of streamNames) {
      try {
        const streamInfo = await this.eventBus.getStreamInfo(streamName);
        const consumerGroups = await this.eventBus.getConsumerGroupInfo(streamName);

        let totalPendingMessages = 0;
        for (const group of consumerGroups) {
          const pending = await this.eventBus.getPendingMessages(streamName, group.name);
          totalPendingMessages += pending.pending;
        }

        metrics.push({
          streamName,
          totalMessages: streamInfo.length,
          pendingMessages: totalPendingMessages,
          consumerGroups: consumerGroups.length,
          lastActivity: new Date(streamInfo.lastGeneratedId ? 
            parseInt(streamInfo.lastGeneratedId.split('-')[0]) : Date.now())
        });
      } catch (error) {
        this.logger.error(`Failed to get metrics for stream ${streamName}:`, error);
        metrics.push({
          streamName,
          totalMessages: 0,
          pendingMessages: 0,
          consumerGroups: 0,
          lastActivity: new Date(0)
        });
      }
    }

    return metrics;
  }

  async getConsumerMetrics(streamName: string): Promise<ConsumerMetrics[]> {
    const metrics: ConsumerMetrics[] = [];

    try {
      const consumerGroups = await this.eventBus.getConsumerGroupInfo(streamName);

      for (const group of consumerGroups) {
        const pending = await this.eventBus.getPendingMessages(streamName, group.name);
        
        for (const consumer of group.consumers || []) {
          metrics.push({
            consumerGroup: group.name,
            consumerName: consumer.name,
            streamName,
            pendingMessages: consumer.pending || 0,
            processedMessages: consumer.delivered || 0,
            failedMessages: 0, // This would need to be tracked separately
            lastActivity: new Date(consumer.idle ? Date.now() - consumer.idle : Date.now())
          });
        }
      }
    } catch (error) {
      this.logger.error(`Failed to get consumer metrics for stream ${streamName}:`, error);
    }

    return metrics;
  }

  async getDeadLetterQueueStatus(): Promise<{
    messageCount: number;
    oldestMessage?: Date;
    newestMessage?: Date;
    messages: any[];
  }> {
    try {
      const messages = await this.eventBus.getDeadLetterMessages(1000);
      
      let oldestMessage: Date | undefined;
      let newestMessage: Date | undefined;

      if (messages.length > 0) {
        const timestamps = messages.map(msg => new Date(parseInt(msg.timestamp)));
        oldestMessage = new Date(Math.min(...timestamps.map(d => d.getTime())));
        newestMessage = new Date(Math.max(...timestamps.map(d => d.getTime())));
      }

      return {
        messageCount: messages.length,
        oldestMessage,
        newestMessage,
        messages: messages.slice(0, 10) // Return first 10 for inspection
      };
    } catch (error) {
      this.logger.error('Failed to get dead letter queue status:', error);
      return {
        messageCount: 0,
        messages: []
      };
    }
  }

  async reprocessFailedMessages(
    streamName: string,
    consumerGroup: string,
    messageIds?: string[]
  ): Promise<{
    reprocessed: number;
    failed: number;
    errors: string[];
  }> {
    const result = {
      reprocessed: 0,
      failed: 0,
      errors: [] as string[]
    };

    try {
      // If no specific message IDs provided, get all pending messages
      let targetMessageIds = messageIds;
      if (!targetMessageIds) {
        const pending = await this.eventBus.getPendingMessages(streamName, consumerGroup);
        targetMessageIds = pending.messages?.map((msg: any) => msg.id) || [];
      }

      for (const messageId of targetMessageIds || []) {
        try {
          await this.eventBus.reprocessDeadLetterMessage(messageId, streamName);
          result.reprocessed++;
        } catch (error) {
          result.failed++;
          result.errors.push(`Failed to reprocess ${messageId}: ${error}`);
        }
      }

      this.logger.info('Reprocessing completed', {
        streamName,
        consumerGroup,
        reprocessed: result.reprocessed,
        failed: result.failed
      });
    } catch (error) {
      this.logger.error('Error during message reprocessing:', error);
      result.errors.push(`General error: ${error}`);
    }

    return result;
  }

  async cleanupOldMessages(
    streamName: string,
    olderThanMs: number = 7 * 24 * 60 * 60 * 1000 // 7 days
  ): Promise<number> {
    try {
      // This would need to be implemented based on your retention policy
      // For now, we'll just clean up the dead letter queue
      const deletedCount = await this.eventBus.cleanupDeadLetterQueue(olderThanMs);
      
      this.logger.info('Message cleanup completed', {
        streamName,
        deletedCount,
        olderThanMs
      });

      return deletedCount;
    } catch (error) {
      this.logger.error('Error during message cleanup:', error);
      throw error;
    }
  }

  async generateHealthReport(): Promise<{
    overall: 'healthy' | 'degraded' | 'unhealthy';
    eventBus: any;
    streams: StreamMetrics[];
    deadLetterQueue: any;
    alerts: string[];
    timestamp: Date;
  }> {
    const alerts: string[] = [];
    const eventBusHealth = await this.eventBus.getHealthStatus();
    
    // Get metrics for common streams
    const commonStreams = ['booking', 'user', 'audit', 'notification'];
    const streamMetrics = await this.getStreamMetrics(commonStreams);
    
    const deadLetterStatus = await this.getDeadLetterQueueStatus();

    // Check thresholds and generate alerts
    for (const stream of streamMetrics) {
      if (stream.pendingMessages > this.config.alertThresholds.maxPendingMessages!) {
        alerts.push(`High pending messages in stream ${stream.streamName}: ${stream.pendingMessages}`);
      }
    }

    if (deadLetterStatus.messageCount > this.config.alertThresholds.maxDeadLetterMessages!) {
      alerts.push(`High dead letter queue count: ${deadLetterStatus.messageCount}`);
    }

    const eventBusMetrics = this.eventBus.getMetrics();
    const failureRate = eventBusMetrics.consumed > 0 ? 
      eventBusMetrics.failed / eventBusMetrics.consumed : 0;
    
    if (failureRate > this.config.alertThresholds.maxFailureRate!) {
      alerts.push(`High failure rate: ${(failureRate * 100).toFixed(2)}%`);
    }

    // Determine overall health
    let overall: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    if (eventBusHealth.status === 'unhealthy' || alerts.length > 5) {
      overall = 'unhealthy';
    } else if (eventBusHealth.status === 'degraded' || alerts.length > 0) {
      overall = 'degraded';
    }

    return {
      overall,
      eventBus: eventBusHealth,
      streams: streamMetrics,
      deadLetterQueue: deadLetterStatus,
      alerts,
      timestamp: new Date()
    };
  }

  private async performHealthCheck(): Promise<void> {
    const report = await this.generateHealthReport();
    
    if (report.overall === 'unhealthy') {
      this.logger.error('Event bus health check: UNHEALTHY', {
        alerts: report.alerts,
        eventBusStatus: report.eventBus.status
      });
    } else if (report.overall === 'degraded') {
      this.logger.warn('Event bus health check: DEGRADED', {
        alerts: report.alerts,
        eventBusStatus: report.eventBus.status
      });
    } else {
      this.logger.debug('Event bus health check: HEALTHY', {
        streamsCount: report.streams.length,
        deadLetterCount: report.deadLetterQueue.messageCount
      });
    }
  }
}