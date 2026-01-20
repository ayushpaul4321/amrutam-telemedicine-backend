import winston from 'winston';
import { EventMessage, EventConsumer } from '@amrutam/utils';
import { NotificationService } from '../services/notification.service';

export class BookingEventsConsumer {
  private notificationService: NotificationService;
  private logger: winston.Logger;

  constructor(notificationService: NotificationService, logger: winston.Logger) {
    this.notificationService = notificationService;
    this.logger = logger;
  }

  getConsumer(): EventConsumer {
    return {
      consumerGroup: 'notification-service',
      consumerName: 'booking-events-consumer',
      streamName: 'booking',
      handler: this.handleEvent.bind(this),
      onError: this.handleError.bind(this)
    };
  }

  private async handleEvent(event: EventMessage): Promise<void> {
    this.logger.info('Processing booking event', {
      eventId: event.id,
      eventType: event.type,
      aggregateId: event.aggregateId,
      correlationId: event.metadata.correlationId
    });

    try {
      switch (event.type) {
        case 'CONSULTATION_BOOKED':
          await this.handleConsultationBooked(event);
          break;
        
        case 'CONSULTATION_CANCELLED':
          await this.handleConsultationCancelled(event);
          break;
        
        case 'CONSULTATION_STATUS_UPDATED':
          await this.handleConsultationStatusUpdated(event);
          break;
        
        default:
          this.logger.debug('Unhandled booking event type', {
            eventType: event.type,
            eventId: event.id
          });
      }
    } catch (error) {
      this.logger.error('Error handling booking event', {
        error,
        eventId: event.id,
        eventType: event.type,
        correlationId: event.metadata.correlationId
      });
      throw error;
    }
  }

  private async handleConsultationBooked(event: EventMessage): Promise<void> {
    const { consultationId, patientId, doctorId, scheduledAt, notes } = event.data;

    // In a real implementation, we would fetch patient and doctor details from the database
    // For now, we'll use placeholder data
    const notificationData = {
      patientEmail: `patient-${patientId}@example.com`, // Would be fetched from user service
      patientName: `Patient ${patientId}`, // Would be fetched from user service
      doctorName: `Doctor ${doctorId}`, // Would be fetched from user service
      specialization: 'General Medicine', // Would be fetched from user service
      scheduledAt: new Date(scheduledAt).toLocaleString(),
      consultationId,
      correlationId: event.metadata.correlationId
    };

    await this.notificationService.sendBookingConfirmation(notificationData);

    this.logger.info('Booking confirmation notification sent', {
      consultationId,
      patientId,
      doctorId,
      correlationId: event.metadata.correlationId
    });
  }

  private async handleConsultationCancelled(event: EventMessage): Promise<void> {
    const { 
      consultationId, 
      patientId, 
      doctorId, 
      originalScheduledAt, 
      reason, 
      cancelledBy 
    } = event.data;

    // In a real implementation, we would fetch patient and doctor details from the database
    const notificationData = {
      patientEmail: `patient-${patientId}@example.com`, // Would be fetched from user service
      patientName: `Patient ${patientId}`, // Would be fetched from user service
      doctorName: `Doctor ${doctorId}`, // Would be fetched from user service
      scheduledAt: new Date(originalScheduledAt).toLocaleString(),
      consultationId,
      reason: reason || 'No reason provided',
      correlationId: event.metadata.correlationId
    };

    await this.notificationService.sendBookingCancellation(notificationData);

    this.logger.info('Booking cancellation notification sent', {
      consultationId,
      patientId,
      doctorId,
      cancelledBy,
      correlationId: event.metadata.correlationId
    });
  }

  private async handleConsultationStatusUpdated(event: EventMessage): Promise<void> {
    const { consultationId, oldStatus, newStatus, completedAt } = event.data;

    // Handle specific status transitions that require notifications
    if (newStatus === 'COMPLETED' && completedAt) {
      this.logger.info('Consultation completed, prescription notification may be needed', {
        consultationId,
        completedAt,
        correlationId: event.metadata.correlationId
      });
      
      // In a real implementation, we might check if a prescription was created
      // and send a prescription ready notification
    }

    this.logger.debug('Consultation status updated', {
      consultationId,
      oldStatus,
      newStatus,
      correlationId: event.metadata.correlationId
    });
  }

  private async handleError(error: Error, event?: EventMessage): Promise<void> {
    this.logger.error('Error in booking events consumer', {
      error: error.message,
      stack: error.stack,
      eventId: event?.id,
      eventType: event?.type,
      correlationId: event?.metadata.correlationId
    });

    // In a real implementation, you might want to:
    // 1. Send alerts to monitoring systems
    // 2. Store failed events for manual processing
    // 3. Implement retry logic with exponential backoff
  }
}