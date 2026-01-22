import { AvailabilitySlot, Consultation, BookingRequest } from '@amrutam/types';

// Extended booking request with additional validation
export interface CreateBookingRequest extends BookingRequest {
  scheduledAt: Date;
  notes?: string;
  consultationFee?: number; // For saga pattern
  useDistributedTransaction?: boolean; // Flag to use saga pattern
  // Event context fields
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
}

// Booking response with additional metadata
export interface BookingResponse {
  consultation: Consultation;
  slot: AvailabilitySlot;
  message: string;
}

// Availability slot creation request
export interface CreateAvailabilitySlotRequest {
  doctorId: string;
  startTime: Date;
  endTime: Date;
  status?: 'AVAILABLE' | 'BLOCKED';
}

// Availability slot update request
export interface UpdateAvailabilitySlotRequest {
  status?: 'AVAILABLE' | 'BOOKED' | 'BLOCKED';
  version: number; // For optimistic locking
}

// Availability query with pagination
export interface AvailabilityQueryRequest {
  doctorId?: string;
  specialization?: string;
  startDate: Date;
  endDate: Date;
  status?: AvailabilitySlot['status'];
  page?: number;
  limit?: number;
}

// Booking cancellation request
export interface CancelBookingRequest {
  consultationId: string;
  reason?: string;
  cancelledBy: string; // userId
  // Event context fields
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
}

// Idempotency tracking
export interface IdempotencyRecord {
  key: string;
  consultationId: string;
  createdAt: Date;
  expiresAt: Date;
}

// Booking statistics
export interface BookingStats {
  totalSlots: number;
  availableSlots: number;
  bookedSlots: number;
  blockedSlots: number;
}

// Error types specific to booking service
export class BookingConflictError extends Error {
  constructor(message: string, public slotId?: string) {
    super(message);
    this.name = 'BookingConflictError';
  }
}

export class SlotNotAvailableError extends Error {
  constructor(slotId: string) {
    super(`Availability slot ${slotId} is not available for booking`);
    this.name = 'SlotNotAvailableError';
  }
}

export class OptimisticLockError extends Error {
  constructor(resource: string, id: string) {
    super(`Optimistic lock failed for ${resource} with id ${id}. Resource was modified by another process.`);
    this.name = 'OptimisticLockError';
  }
}

export class IdempotencyKeyExistsError extends Error {
  constructor(key: string, existingConsultationId: string) {
    super(`Idempotency key ${key} already exists for consultation ${existingConsultationId}`);
    this.name = 'IdempotencyKeyExistsError';
    this.existingConsultationId = existingConsultationId;
  }
  
  public readonly existingConsultationId: string;
}