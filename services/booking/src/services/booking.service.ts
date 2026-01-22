import { DatabaseConnection } from '@amrutam/utils';
import { Consultation, AvailabilitySlot } from '@amrutam/types';
import { ConsultationRepository } from '../repositories/consultation.repository';
import { AvailabilitySlotRepository } from '../repositories/availability-slot.repository';
import { IdempotencyRepository } from '../repositories/idempotency.repository';
import { EventRepository } from '../repositories/event.repository';
import { EventBusService, ResilienceManager, ResiliencePatterns } from '@amrutam/utils';
import { BookingSaga, createBookingSaga, BookingContext } from '../sagas/booking-saga';
import { 
  CreateBookingRequest, 
  BookingResponse, 
  CancelBookingRequest,
  BookingConflictError,
  SlotNotAvailableError,
  IdempotencyKeyExistsError
} from '../types';

export class BookingService {
  private consultationRepo: ConsultationRepository;
  private availabilityRepo: AvailabilitySlotRepository;
  private idempotencyRepo: IdempotencyRepository;
  private eventRepo: EventRepository;
  private db: DatabaseConnection;
  private eventBusService?: EventBusService;
  private resilienceManager?: ResilienceManager;
  private bookingSaga?: BookingSaga;

  constructor(
    db: DatabaseConnection, 
    eventBusService?: EventBusService,
    resilienceManager?: ResilienceManager
  ) {
    this.db = db;
    this.eventBusService = eventBusService;
    this.resilienceManager = resilienceManager;
    this.consultationRepo = new ConsultationRepository(db);
    this.availabilityRepo = new AvailabilitySlotRepository(db);
    this.idempotencyRepo = new IdempotencyRepository(db);
    this.eventRepo = new EventRepository(db);

    // Initialize booking saga if resilience manager is available
    if (this.resilienceManager) {
      this.bookingSaga = createBookingSaga(
        this.resilienceManager,
        this.db,
        this.eventBusService
      );
    }
  }

  async createBooking(request: CreateBookingRequest): Promise<BookingResponse> {
    // Use saga pattern for complex booking workflow if available
    if (this.bookingSaga && request.useDistributedTransaction) {
      return this.createBookingWithSaga(request);
    }

    // Fallback to traditional transaction-based approach
    return this.createBookingTraditional(request);
  }

  private async createBookingWithSaga(request: CreateBookingRequest): Promise<BookingResponse> {
    const bookingId = `booking_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const context: BookingContext = {
      bookingId,
      patientId: request.patientId,
      doctorId: request.doctorId,
      slotId: request.slotId,
      consultationFee: request.consultationFee || 0
    };

    try {
      const sagaResult = await this.bookingSaga!.executeBookingWorkflow(context);
      
      if (sagaResult.success) {
        // Retrieve the created consultation
        const consultation = await this.consultationRepo.findById(bookingId);
        const slot = await this.availabilityRepo.findById(request.slotId);
        
        if (consultation && slot) {
          return {
            consultation,
            slot,
            message: 'Booking created successfully using distributed transaction'
          };
        } else {
          throw new Error('Booking saga completed but consultation not found');
        }
      } else {
        throw new Error(`Booking saga failed: ${sagaResult.error?.message}`);
      }
    } catch (error) {
      console.error('Saga-based booking failed:', error);
      throw error;
    }
  }

  private async createBookingTraditional(request: CreateBookingRequest): Promise<BookingResponse> {
    // Check for existing idempotency key
    const existingIdempotency = await this.idempotencyRepo.findActiveByKey(request.idempotencyKey);
    if (existingIdempotency) {
      // Return existing consultation
      const existingConsultation = await this.consultationRepo.findById(existingIdempotency.consultationId);
      const slot = await this.availabilityRepo.findById(request.slotId);
      
      if (existingConsultation && slot) {
        return {
          consultation: existingConsultation,
          slot,
          message: 'Booking already exists (idempotency key matched)'
        };
      }
    }

    // Use resilience patterns if available
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      return await this.db.transaction(async (client) => {
        // Lock the availability slot for update
        const slot = await this.availabilityRepo.findByIdForUpdate(request.slotId, client);
        
        if (!slot) {
          throw new Error(`Availability slot with id ${request.slotId} not found`);
        }

        if (slot.status !== 'AVAILABLE') {
          throw new SlotNotAvailableError(request.slotId);
        }

        // Verify the slot belongs to the requested doctor
        if (slot.doctorId !== request.doctorId) {
          throw new BookingConflictError(
            `Slot ${request.slotId} does not belong to doctor ${request.doctorId}`,
            request.slotId
          );
        }

        // Check if slot is already booked (double-check after lock)
        const existingConsultation = await this.consultationRepo.findBySlotId(request.slotId);
        if (existingConsultation) {
          throw new BookingConflictError(
            `Slot ${request.slotId} is already booked`,
            request.slotId
          );
        }

        // Create the consultation
        const consultation = await this.consultationRepo.create(request, client);

        // Update slot status to BOOKED with optimistic locking
        const updatedSlot = await this.availabilityRepo.updateWithOptimisticLock(
          request.slotId,
          { status: 'BOOKED', version: slot.version },
          client
        );

        // Create idempotency record
        await this.idempotencyRepo.create(
          request.idempotencyKey,
          consultation.id,
          24, // 24 hours expiration
          client
        );

        // Publish booking event to database (for local processing)
        await this.eventRepo.create(
          'CONSULTATION_BOOKED',
          consultation.id,
          'consultation',
          {
            consultationId: consultation.id,
            patientId: consultation.patientId,
            doctorId: consultation.doctorId,
            slotId: consultation.slotId,
            scheduledAt: consultation.scheduledAt.toISOString(),
            notes: consultation.notes
          },
          {
            idempotencyKey: request.idempotencyKey,
            createdBy: 'booking_service',
            timestamp: new Date().toISOString()
          },
          client
        );

        // Publish booking event to event bus (for distributed processing)
        if (this.eventBusService) {
          const eventContext = await this.eventBusService.createEventContext(undefined, {
            userId: consultation.patientId,
            sessionId: request.sessionId,
            ipAddress: request.ipAddress,
            userAgent: request.userAgent
          });

          await this.eventBusService.publishBookingEvent(
            'CONSULTATION_BOOKED',
            consultation.id,
            {
              consultationId: consultation.id,
              patientId: consultation.patientId,
              doctorId: consultation.doctorId,
              slotId: consultation.slotId,
              scheduledAt: consultation.scheduledAt.toISOString(),
              notes: consultation.notes
            },
            {
              context: eventContext,
              metadata: {
                idempotencyKey: request.idempotencyKey
              },
              retryOnFailure: true,
              maxRetries: 3
            }
          );
        }

        // Publish slot update event to database
        await this.eventRepo.create(
          'AVAILABILITY_SLOT_BOOKED',
          updatedSlot.id,
          'availability_slot',
          {
            slotId: updatedSlot.id,
            doctorId: updatedSlot.doctorId,
            consultationId: consultation.id,
            bookedAt: new Date().toISOString()
          },
          {
            triggeredBy: 'booking_service',
            timestamp: new Date().toISOString()
          },
          client
        );

        // Publish slot update event to event bus
        if (this.eventBusService) {
          const eventContext = await this.eventBusService.createEventContext(undefined, {
            userId: consultation.patientId,
            sessionId: request.sessionId,
            ipAddress: request.ipAddress,
            userAgent: request.userAgent
          });

          await this.eventBusService.publishBookingEvent(
            'AVAILABILITY_SLOT_BOOKED',
            updatedSlot.id,
            {
              slotId: updatedSlot.id,
              doctorId: updatedSlot.doctorId,
              consultationId: consultation.id,
              bookedAt: new Date().toISOString()
            },
            {
              context: eventContext,
              retryOnFailure: true,
              maxRetries: 3
            }
          );
        }

        return {
          consultation,
          slot: updatedSlot,
          message: 'Booking created successfully'
        };
      });
    });
  }

  async getBooking(consultationId: string): Promise<Consultation | null> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      return await this.consultationRepo.findById(consultationId);
    });
  }

  async getBookingsByPatient(
    patientId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{
    consultations: Consultation[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      const offset = (page - 1) * limit;
      const result = await this.consultationRepo.findByPatient(patientId, limit, offset);

      return {
        ...result,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit)
      };
    });
  }

  async getBookingsByDoctor(
    doctorId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{
    consultations: Consultation[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      const offset = (page - 1) * limit;
      const result = await this.consultationRepo.findByDoctor(doctorId, limit, offset);

      return {
        ...result,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit)
      };
    });
  }

  async cancelBooking(request: CancelBookingRequest): Promise<{
    consultation: Consultation;
    slot: AvailabilitySlot;
    message: string;
  }> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      return await this.db.transaction(async (client) => {
        // Get the consultation
        const consultation = await this.consultationRepo.findById(request.consultationId);
        if (!consultation) {
          throw new Error(`Consultation with id ${request.consultationId} not found`);
        }

        if (consultation.status === 'CANCELLED') {
          throw new Error('Consultation is already cancelled');
        }

        if (consultation.status === 'COMPLETED') {
          throw new Error('Cannot cancel a completed consultation');
        }

        // Cancel the consultation
        const cancelledConsultation = await this.consultationRepo.cancel(request);
        if (!cancelledConsultation) {
          throw new Error('Failed to cancel consultation');
        }

        // Get and update the slot back to AVAILABLE
        const slot = await this.availabilityRepo.findByIdForUpdate(consultation.slotId, client);
        if (!slot) {
          throw new Error(`Availability slot with id ${consultation.slotId} not found`);
        }

        const updatedSlot = await this.availabilityRepo.updateWithOptimisticLock(
          consultation.slotId,
          { status: 'AVAILABLE', version: slot.version },
          client
        );

        // Publish cancellation event to database
        await this.eventRepo.create(
          'CONSULTATION_CANCELLED',
          cancelledConsultation.id,
          'consultation',
          {
            consultationId: cancelledConsultation.id,
            patientId: cancelledConsultation.patientId,
            doctorId: cancelledConsultation.doctorId,
            slotId: cancelledConsultation.slotId,
            cancelledBy: request.cancelledBy,
            reason: request.reason,
            originalScheduledAt: consultation.scheduledAt.toISOString()
          },
          {
            cancelledBy: request.cancelledBy,
            timestamp: new Date().toISOString()
          },
          client
        );

        // Publish cancellation event to event bus
        if (this.eventBusService) {
          const eventContext = await this.eventBusService.createEventContext(undefined, {
            userId: request.cancelledBy,
            sessionId: request.sessionId,
            ipAddress: request.ipAddress,
            userAgent: request.userAgent
          });

          await this.eventBusService.publishBookingEvent(
            'CONSULTATION_CANCELLED',
            cancelledConsultation.id,
            {
              consultationId: cancelledConsultation.id,
              patientId: cancelledConsultation.patientId,
              doctorId: cancelledConsultation.doctorId,
              slotId: cancelledConsultation.slotId,
              cancelledBy: request.cancelledBy,
              reason: request.reason,
              originalScheduledAt: consultation.scheduledAt.toISOString()
            },
            {
              context: eventContext,
              retryOnFailure: true,
              maxRetries: 3
            }
          );
        }

        // Publish slot availability event to database
        await this.eventRepo.create(
          'AVAILABILITY_SLOT_RELEASED',
          updatedSlot.id,
          'availability_slot',
          {
            slotId: updatedSlot.id,
            doctorId: updatedSlot.doctorId,
            releasedFromConsultationId: cancelledConsultation.id,
            releasedAt: new Date().toISOString()
          },
          {
            triggeredBy: 'booking_service',
            timestamp: new Date().toISOString()
          },
          client
        );

        // Publish slot availability event to event bus
        if (this.eventBusService) {
          const eventContext = await this.eventBusService.createEventContext(undefined, {
            userId: request.cancelledBy,
            sessionId: request.sessionId,
            ipAddress: request.ipAddress,
            userAgent: request.userAgent
          });

          await this.eventBusService.publishBookingEvent(
            'AVAILABILITY_SLOT_RELEASED',
            updatedSlot.id,
            {
              slotId: updatedSlot.id,
              doctorId: updatedSlot.doctorId,
              releasedFromConsultationId: cancelledConsultation.id,
              releasedAt: new Date().toISOString()
            },
            {
              context: eventContext,
              retryOnFailure: true,
              maxRetries: 3
            }
          );
        }

        return {
          consultation: cancelledConsultation,
          slot: updatedSlot,
          message: 'Booking cancelled successfully'
        };
      });
    });
  }

  async updateBookingStatus(
    consultationId: string,
    status: Consultation['status']
  ): Promise<Consultation> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      return await this.db.transaction(async (client) => {
        const consultation = await this.consultationRepo.findById(consultationId);
        if (!consultation) {
          throw new Error(`Consultation with id ${consultationId} not found`);
        }

        const completedAt = status === 'COMPLETED' ? new Date() : undefined;
        const updatedConsultation = await this.consultationRepo.updateStatus(
          consultationId,
          status,
          completedAt
        );

        if (!updatedConsultation) {
          throw new Error('Failed to update consultation status');
        }

        // Publish status update event to database
        await this.eventRepo.create(
          'CONSULTATION_STATUS_UPDATED',
          updatedConsultation.id,
          'consultation',
          {
            consultationId: updatedConsultation.id,
            oldStatus: consultation.status,
            newStatus: status,
            completedAt: completedAt?.toISOString()
          },
          {
            updatedBy: 'booking_service',
            timestamp: new Date().toISOString()
          },
          client
        );

        // Publish status update event to event bus
        if (this.eventBusService) {
          const eventContext = await this.eventBusService.createEventContext();

          await this.eventBusService.publishBookingEvent(
            'CONSULTATION_STATUS_UPDATED',
            updatedConsultation.id,
            {
              consultationId: updatedConsultation.id,
              oldStatus: consultation.status,
              newStatus: status,
              completedAt: completedAt?.toISOString()
            },
            {
              context: eventContext,
              retryOnFailure: true,
              maxRetries: 3
            }
          );
        }

        return updatedConsultation;
      });
    });
  }

  async getUpcomingBookings(
    doctorId?: string,
    patientId?: string,
    hoursAhead: number = 24
  ): Promise<Consultation[]> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      return await this.consultationRepo.findUpcoming(doctorId, patientId, hoursAhead);
    });
  }

  async getBookingsByStatus(
    status: Consultation['status'],
    page: number = 1,
    limit: number = 20
  ): Promise<{
    consultations: Consultation[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      const offset = (page - 1) * limit;
      const result = await this.consultationRepo.findByStatus(status, limit, offset);

      return {
        ...result,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit)
      };
    });
  }

  async cleanupExpiredIdempotencyKeys(): Promise<number> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      return await this.idempotencyRepo.deleteExpired();
    });
  }

  async getIdempotencyStats(): Promise<{
    total: number;
    active: number;
    expired: number;
  }> {
    const executeWithResilience = this.resilienceManager 
      ? (operation: () => Promise<any>) => ResiliencePatterns.databaseOperation(this.resilienceManager!, operation)
      : (operation: () => Promise<any>) => operation();

    return await executeWithResilience(async () => {
      return await this.idempotencyRepo.getStats();
    });
  }

  // Resilience-specific methods
  public getResilienceMetrics(): any {
    if (!this.resilienceManager) {
      return { error: 'Resilience manager not configured' };
    }
    return this.resilienceManager.getServiceMetrics();
  }

  public async runHealthCheck(): Promise<any> {
    if (!this.resilienceManager) {
      // Fallback health check
      try {
        await this.db.query('SELECT 1');
        return { status: 'HEALTHY', service: 'booking-service' };
      } catch (error) {
        return { status: 'UNHEALTHY', service: 'booking-service', error };
      }
    }
    return this.resilienceManager.runHealthCheck();
  }
}