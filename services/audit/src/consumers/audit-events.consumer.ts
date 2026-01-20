import winston from 'winston';
import { EventMessage, EventConsumer } from '@amrutam/utils';
import { AuditRepository } from '../repositories/audit.repository';
import { AuditLogCreate } from '../types';

export class AuditEventsConsumer {
  private auditRepository: AuditRepository;
  private logger: winston.Logger;

  constructor(auditRepository: AuditRepository, logger: winston.Logger) {
    this.auditRepository = auditRepository;
    this.logger = logger;
  }

  getConsumer(): EventConsumer {
    return {
      consumerGroup: 'audit-service',
      consumerName: 'audit-events-consumer',
      streamName: 'booking',
      handler: this.handleEvent.bind(this),
      onError: this.handleError.bind(this)
    };
  }

  private async handleEvent(event: EventMessage): Promise<void> {
    this.logger.info('Processing event for audit logging', {
      eventId: event.id,
      eventType: event.type,
      aggregateId: event.aggregateId,
      correlationId: event.metadata.correlationId
    });

    try {
      const auditLog = this.createAuditLogFromEvent(event);
      await this.auditRepository.create(auditLog);

      this.logger.info('Audit log created successfully', {
        eventId: event.id,
        eventType: event.type,
        aggregateId: event.aggregateId,
        correlationId: event.metadata.correlationId
      });
    } catch (error) {
      this.logger.error('Error creating audit log from event', {
        error,
        eventId: event.id,
        eventType: event.type,
        correlationId: event.metadata.correlationId
      });
      throw error;
    }
  }

  private createAuditLogFromEvent(event: EventMessage): AuditLogCreate {
    // Extract actor information from event metadata or data
    const actorId = event.data.patientId || event.data.doctorId || event.metadata.source || 'system';
    
    // Map event type to audit action
    const action = this.mapEventTypeToAction(event.type);
    
    // Determine resource type from aggregate type
    const resource = event.aggregateType;
    
    return {
      actorId,
      action,
      resource,
      resourceId: event.aggregateId,
      newValues: event.data,
      correlationId: event.metadata.correlationId,
      eventId: event.id,
      ipAddress: event.metadata.ipAddress,
      userAgent: event.metadata.userAgent,
      sessionId: event.metadata.sessionId
    };
  }

  private mapEventTypeToAction(eventType: string): string {
    const actionMap: Record<string, string> = {
      'CONSULTATION_BOOKED': 'CREATE_BOOKING',
      'CONSULTATION_CANCELLED': 'CANCEL_BOOKING',
      'CONSULTATION_STATUS_UPDATED': 'UPDATE_BOOKING_STATUS',
      'AVAILABILITY_SLOT_BOOKED': 'BOOK_SLOT',
      'AVAILABILITY_SLOT_RELEASED': 'RELEASE_SLOT',
      'USER_CREATED': 'CREATE_USER',
      'USER_UPDATED': 'UPDATE_USER',
      'DOCTOR_VERIFIED': 'VERIFY_DOCTOR',
      'PRESCRIPTION_CREATED': 'CREATE_PRESCRIPTION',
      'CONSULTATION_COMPLETED': 'COMPLETE_CONSULTATION'
    };

    return actionMap[eventType] || eventType;
  }

  private async handleError(error: Error, event?: EventMessage): Promise<void> {
    this.logger.error('Error in audit events consumer', {
      error: error.message,
      stack: error.stack,
      eventId: event?.id,
      eventType: event?.type,
      correlationId: event?.metadata.correlationId
    });

    // For audit logging, we might want to be more aggressive about retries
    // since audit logs are critical for compliance
    
    // In a real implementation, you might want to:
    // 1. Store failed audit events in a separate table for manual processing
    // 2. Send critical alerts to compliance team
    // 3. Implement circuit breaker to prevent cascading failures
  }
}