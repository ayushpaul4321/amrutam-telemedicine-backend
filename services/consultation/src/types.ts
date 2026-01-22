import { Consultation, Prescription } from '@amrutam/types';

// Extended consultation request with additional validation
export interface CreateConsultationRequest {
  patientId: string;
  doctorId: string;
  slotId: string;
  scheduledAt: Date;
  notes?: string;
  // Event context fields
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
}

// Consultation update request
export interface UpdateConsultationRequest {
  status?: Consultation['status'];
  notes?: string;
  completedAt?: Date;
  // Event context fields
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
}

// Prescription creation request
export interface CreatePrescriptionRequest {
  consultationId: string;
  medication: string;
  dosage: string;
  duration: string;
  instructions: string;
  // Event context fields
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
}

// Prescription update request
export interface UpdatePrescriptionRequest {
  medication?: string;
  dosage?: string;
  duration?: string;
  instructions?: string;
  // Event context fields
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
}

// Consultation response with additional metadata
export interface ConsultationResponse {
  consultation: Consultation;
  prescriptions?: Prescription[];
  message: string;
}

// Consultation query with pagination
export interface ConsultationQueryRequest {
  patientId?: string;
  doctorId?: string;
  status?: Consultation['status'];
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

// Prescription query with pagination
export interface PrescriptionQueryRequest {
  consultationId?: string;
  patientId?: string;
  doctorId?: string;
  medication?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

// Consultation completion request
export interface CompleteConsultationRequest {
  consultationId: string;
  notes?: string;
  prescriptions?: CreatePrescriptionRequest[];
  // Event context fields
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
}

// Billing event data
export interface BillingEventData {
  consultationId: string;
  patientId: string;
  doctorId: string;
  amount: number;
  currency: string;
  completedAt: Date;
  sessionId?: string;
}

// PHI encryption metadata
export interface PHIEncryptionMetadata {
  algorithm: string;
  keyVersion: string;
  iv: string;
  authTag: string;
}

// Encrypted PHI data
export interface EncryptedPHI {
  encryptedData: string;
  metadata: PHIEncryptionMetadata;
}

// Error types specific to consultation service
export class ConsultationNotFoundError extends Error {
  constructor(consultationId: string) {
    super(`Consultation with id ${consultationId} not found`);
    this.name = 'ConsultationNotFoundError';
  }
}

export class PrescriptionNotFoundError extends Error {
  constructor(prescriptionId: string) {
    super(`Prescription with id ${prescriptionId} not found`);
    this.name = 'PrescriptionNotFoundError';
  }
}

export class ConsultationStatusError extends Error {
  constructor(currentStatus: string, requiredStatus: string) {
    super(`Consultation status is ${currentStatus}, but ${requiredStatus} is required for this operation`);
    this.name = 'ConsultationStatusError';
  }
}

export class UnauthorizedAccessError extends Error {
  constructor(resource: string, userId: string) {
    super(`User ${userId} is not authorized to access ${resource}`);
    this.name = 'UnauthorizedAccessError';
  }
}

export class PHIEncryptionError extends Error {
  constructor(message: string) {
    super(`PHI encryption error: ${message}`);
    this.name = 'PHIEncryptionError';
  }
}

export class BillingEventError extends Error {
  constructor(message: string) {
    super(`Billing event error: ${message}`);
    this.name = 'BillingEventError';
  }
}