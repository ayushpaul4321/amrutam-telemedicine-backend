// Core entity interfaces for Amrutam Telemedicine Platform
// Based on design document specifications

export interface User {
  id: string;           // UUID
  email: string;        // Unique identifier
  role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
  mfaEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Doctor {
  userId: string;       // FK to User
  specialization: string;
  licenseId: string;    // Medical license
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  consultationFee: number;
  experience: number;   // Years of experience
}

export interface AvailabilitySlot {
  id: string;           // UUID
  doctorId: string;     // FK to Doctor
  startTime: Date;
  endTime: Date;
  status: 'AVAILABLE' | 'BOOKED' | 'BLOCKED';
  version: number;      // For optimistic locking
  createdAt: Date;
}

export interface Consultation {
  id: string;           // UUID
  patientId: string;    // FK to User
  doctorId: string;     // FK to User
  slotId: string;       // FK to AvailabilitySlot
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  scheduledAt: Date;
  completedAt?: Date;
  notes?: string;
  createdAt: Date;
}

export interface Prescription {
  id: string;           // UUID
  consultationId: string; // FK to Consultation
  medication: string;
  dosage: string;
  duration: string;
  instructions: string;
  createdAt: Date;
}

export interface AuditLog {
  id: string;           // UUID
  actorId: string;      // FK to User
  action: string;       // CREATE, UPDATE, DELETE, etc.
  resource: string;     // Table/entity name
  resourceId: string;   // ID of affected resource
  oldValues?: object;   // Previous state
  newValues?: object;   // New state
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
}

// Additional types for API responses and requests
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    correlationId: string;
    details?: any;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Database connection configuration
export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl?: boolean;
  pool?: {
    min: number;
    max: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
  };
}

// JWT token payload
export interface JwtPayload {
  userId: string;
  email: string;
  role: User['role'];
  iat: number;
  exp: number;
}

// Booking request interface
export interface BookingRequest {
  doctorId: string;
  slotId: string;
  patientId: string;
  idempotencyKey: string;
}

// Doctor availability query parameters
export interface AvailabilityQuery {
  doctorId?: string;
  specialization?: string;
  startDate: Date;
  endDate: Date;
  status?: AvailabilitySlot['status'];
}