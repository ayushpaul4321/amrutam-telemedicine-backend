import { 
  Saga, 
  SagaContext, 
  SagaStep, 
  createSaga,
  ResilienceManager,
  ResiliencePatterns
} from '@amrutam/utils';
import { DatabaseConnection } from '@amrutam/utils';
import { EventBusService } from '@amrutam/utils';

export interface BookingContext extends SagaContext {
  bookingId: string;
  patientId: string;
  doctorId: string;
  slotId: string;
  consultationFee: number;
  paymentId?: string;
  notificationId?: string;
  auditLogId?: string;
}

export class BookingSaga {
  private resilienceManager: ResilienceManager;
  private db: DatabaseConnection;
  private eventBusService?: EventBusService;

  constructor(
    resilienceManager: ResilienceManager,
    db: DatabaseConnection,
    eventBusService?: EventBusService
  ) {
    this.resilienceManager = resilienceManager;
    this.db = db;
    this.eventBusService = eventBusService;
  }

  public createBookingWorkflow(bookingId: string): Saga<BookingContext> {
    const saga = this.resilienceManager.createSaga<BookingContext>(`booking-${bookingId}`);

    // Step 1: Reserve availability slot
    saga.addStep(this.createReserveSlotStep());

    // Step 2: Create booking record
    saga.addStep(this.createBookingRecordStep());

    // Step 3: Process payment
    saga.addStep(this.createPaymentStep());

    // Step 4: Send confirmation notification
    saga.addStep(this.createNotificationStep());

    // Step 5: Create audit log
    saga.addStep(this.createAuditLogStep());

    return saga;
  }

  private createReserveSlotStep(): SagaStep<BookingContext> {
    return {
      name: 'reserve-slot',
      execute: async (context: BookingContext) => {
        return ResiliencePatterns.databaseOperation(
          this.resilienceManager,
          async () => {
            // Reserve the availability slot
            const result = await this.db.transaction(async (client) => {
              // Check if slot is still available
              const slotCheck = await client.query(
                'SELECT status FROM availability_slots WHERE id = $1 FOR UPDATE',
                [context.slotId]
              );

              if (slotCheck.rows.length === 0) {
                throw new Error(`Availability slot ${context.slotId} not found`);
              }

              if (slotCheck.rows[0].status !== 'AVAILABLE') {
                throw new Error(`Availability slot ${context.slotId} is not available`);
              }

              // Reserve the slot
              await client.query(
                'UPDATE availability_slots SET status = $1, updated_at = NOW() WHERE id = $2',
                ['RESERVED', context.slotId]
              );

              return { slotId: context.slotId, status: 'RESERVED' };
            });

            console.log(`Slot ${context.slotId} reserved for booking ${context.bookingId}`);
            return result;
          }
        );
      },
      compensate: async (context: BookingContext, result?: any) => {
        if (result) {
          await ResiliencePatterns.databaseOperation(
            this.resilienceManager,
            async () => {
              // Release the reserved slot
              await this.db.query(
                'UPDATE availability_slots SET status = $1, updated_at = NOW() WHERE id = $2',
                ['AVAILABLE', context.slotId]
              );
              console.log(`Slot ${context.slotId} released (compensation)`);
            }
          );
        }
      }
    };
  }

  private createBookingRecordStep(): SagaStep<BookingContext> {
    return {
      name: 'create-booking',
      execute: async (context: BookingContext) => {
        return ResiliencePatterns.databaseOperation(
          this.resilienceManager,
          async () => {
            const result = await this.db.query(
              `INSERT INTO consultations (id, patient_id, doctor_id, slot_id, status, fee, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, NOW())
               RETURNING *`,
              [
                context.bookingId,
                context.patientId,
                context.doctorId,
                context.slotId,
                'PENDING_PAYMENT',
                context.consultationFee
              ]
            );

            console.log(`Booking record created: ${context.bookingId}`);
            return result.rows[0];
          }
        );
      },
      compensate: async (context: BookingContext, result?: any) => {
        if (result) {
          await ResiliencePatterns.databaseOperation(
            this.resilienceManager,
            async () => {
              // Delete the booking record
              await this.db.query(
                'DELETE FROM consultations WHERE id = $1',
                [context.bookingId]
              );
              console.log(`Booking record deleted (compensation): ${context.bookingId}`);
            }
          );
        }
      }
    };
  }

  private createPaymentStep(): SagaStep<BookingContext> {
    return {
      name: 'process-payment',
      execute: async (context: BookingContext) => {
        return ResiliencePatterns.externalApiCall(
          this.resilienceManager,
          async () => {
            // Simulate payment processing
            const paymentId = `pay_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            
            // In a real implementation, this would call a payment service
            await new Promise(resolve => setTimeout(resolve, 100)); // Simulate API call
            
            // Update booking status to confirmed
            await this.db.query(
              'UPDATE consultations SET status = $1, payment_id = $2, updated_at = NOW() WHERE id = $3',
              ['CONFIRMED', paymentId, context.bookingId]
            );

            // Update slot status to booked
            await this.db.query(
              'UPDATE availability_slots SET status = $1, updated_at = NOW() WHERE id = $2',
              ['BOOKED', context.slotId]
            );

            context.paymentId = paymentId;
            console.log(`Payment processed: ${paymentId} for booking ${context.bookingId}`);
            
            return { paymentId, amount: context.consultationFee };
          }
        );
      },
      compensate: async (context: BookingContext, result?: any) => {
        if (result && context.paymentId) {
          await ResiliencePatterns.externalApiCall(
            this.resilienceManager,
            async () => {
              // Simulate payment refund
              console.log(`Payment refunded (compensation): ${context.paymentId}`);
              
              // Update booking status back to pending
              await this.db.query(
                'UPDATE consultations SET status = $1, updated_at = NOW() WHERE id = $2',
                ['PENDING_PAYMENT', context.bookingId]
              );

              // Update slot status back to reserved
              await this.db.query(
                'UPDATE availability_slots SET status = $1, updated_at = NOW() WHERE id = $2',
                ['RESERVED', context.slotId]
              );
            }
          );
        }
      }
    };
  }

  private createNotificationStep(): SagaStep<BookingContext> {
    return {
      name: 'send-notification',
      execute: async (context: BookingContext) => {
        if (!this.eventBusService) {
          console.log('Event bus not configured, skipping notification');
          return { notificationId: 'skipped' };
        }

        return ResiliencePatterns.externalApiCall(
          this.resilienceManager,
          async () => {
            // Publish booking confirmation event
            const event = {
              type: 'BOOKING_CONFIRMED',
              data: {
                bookingId: context.bookingId,
                patientId: context.patientId,
                doctorId: context.doctorId,
                slotId: context.slotId,
                paymentId: context.paymentId
              },
              timestamp: new Date().toISOString()
            };

            // Use the public method for publishing events
            await this.eventBusService!.publishBookingEvent(
              'BOOKING_CONFIRMED',
              context.bookingId,
              event.data,
              {
                retryOnFailure: true,
                maxRetries: 3
              }
            );
            
            const notificationId = `notif_${Date.now()}`;
            context.notificationId = notificationId;
            
            console.log(`Notification sent: ${notificationId} for booking ${context.bookingId}`);
            return { notificationId };
          }
        );
      },
      compensate: async (context: BookingContext, result?: any) => {
        if (result && context.notificationId && this.eventBusService) {
          await ResiliencePatterns.externalApiCall(
            this.resilienceManager,
            async () => {
              // Publish booking cancellation event
              const event = {
                type: 'BOOKING_CANCELLED',
                data: {
                  bookingId: context.bookingId,
                  reason: 'SAGA_COMPENSATION',
                  originalNotificationId: context.notificationId
                },
                timestamp: new Date().toISOString()
              };

              await this.eventBusService!.publishBookingEvent(
                'BOOKING_CANCELLED',
                context.bookingId,
                event.data,
                {
                  retryOnFailure: true,
                  maxRetries: 3
                }
              );
              console.log(`Cancellation notification sent (compensation): ${context.bookingId}`);
            }
          );
        }
      }
    };
  }

  private createAuditLogStep(): SagaStep<BookingContext> {
    return {
      name: 'create-audit-log',
      execute: async (context: BookingContext) => {
        return ResiliencePatterns.databaseOperation(
          this.resilienceManager,
          async () => {
            const auditLogId = `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            
            // Create audit log entry
            await this.db.query(
              `INSERT INTO audit_logs (id, actor_id, action, resource, resource_id, new_values, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
              [
                auditLogId,
                context.patientId,
                'BOOKING_CREATED',
                'consultation',
                context.bookingId,
                JSON.stringify({
                  patientId: context.patientId,
                  doctorId: context.doctorId,
                  slotId: context.slotId,
                  paymentId: context.paymentId,
                  fee: context.consultationFee
                })
              ]
            );

            context.auditLogId = auditLogId;
            console.log(`Audit log created: ${auditLogId} for booking ${context.bookingId}`);
            
            return { auditLogId };
          }
        );
      },
      compensate: async (context: BookingContext, result?: any) => {
        if (result && context.auditLogId) {
          await ResiliencePatterns.databaseOperation(
            this.resilienceManager,
            async () => {
              // Create compensation audit log
              const compensationAuditId = `audit_comp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
              
              await this.db.query(
                `INSERT INTO audit_logs (id, actor_id, action, resource, resource_id, new_values, created_at)
                 VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
                [
                  compensationAuditId,
                  'SYSTEM',
                  'BOOKING_SAGA_COMPENSATION',
                  'consultation',
                  context.bookingId,
                  JSON.stringify({
                    originalAuditLogId: context.auditLogId,
                    reason: 'SAGA_COMPENSATION'
                  })
                ]
              );

              console.log(`Compensation audit log created: ${compensationAuditId}`);
            }
          );
        }
      }
    };
  }

  public async executeBookingWorkflow(context: BookingContext): Promise<any> {
    const saga = this.createBookingWorkflow(context.bookingId);
    
    console.log(`Starting booking saga for booking: ${context.bookingId}`);
    const result = await this.resilienceManager.executeSaga(saga, context);
    
    if (result.success) {
      console.log(`Booking saga completed successfully: ${context.bookingId}`);
    } else {
      console.error(`Booking saga failed: ${context.bookingId}`, result.error);
    }
    
    return result;
  }
}

// Factory function for creating booking saga
export function createBookingSaga(
  resilienceManager: ResilienceManager,
  db: DatabaseConnection,
  eventBusService?: EventBusService
): BookingSaga {
  return new BookingSaga(resilienceManager, db, eventBusService);
}