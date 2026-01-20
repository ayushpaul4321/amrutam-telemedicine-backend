import Joi from 'joi';
import { User, Doctor, AvailabilitySlot, Consultation, Prescription, AuditLog, BookingRequest } from '@amrutam/types';

// User validation schema
export const userSchema = Joi.object<User>({
  id: Joi.string().uuid().required(),
  email: Joi.string().email().required(),
  role: Joi.string().valid('PATIENT', 'DOCTOR', 'ADMIN').required(),
  mfaEnabled: Joi.boolean().required(),
  createdAt: Joi.date().required(),
  updatedAt: Joi.date().required(),
});

// Doctor validation schema
export const doctorSchema = Joi.object<Doctor>({
  userId: Joi.string().uuid().required(),
  specialization: Joi.string().min(2).max(100).required(),
  licenseId: Joi.string().min(5).max(50).required(),
  verificationStatus: Joi.string().valid('PENDING', 'VERIFIED', 'REJECTED').required(),
  consultationFee: Joi.number().positive().precision(2).required(),
  experience: Joi.number().integer().min(0).max(50).required(),
});

// Availability slot validation schema
export const availabilitySlotSchema = Joi.object<AvailabilitySlot>({
  id: Joi.string().uuid().required(),
  doctorId: Joi.string().uuid().required(),
  startTime: Joi.date().required(),
  endTime: Joi.date().greater(Joi.ref('startTime')).required(),
  status: Joi.string().valid('AVAILABLE', 'BOOKED', 'BLOCKED').required(),
  version: Joi.number().integer().min(0).required(),
  createdAt: Joi.date().required(),
});

// Consultation validation schema
export const consultationSchema = Joi.object<Consultation>({
  id: Joi.string().uuid().required(),
  patientId: Joi.string().uuid().required(),
  doctorId: Joi.string().uuid().required(),
  slotId: Joi.string().uuid().required(),
  status: Joi.string().valid('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED').required(),
  scheduledAt: Joi.date().required(),
  completedAt: Joi.date().optional().allow(null),
  notes: Joi.string().max(2000).optional().allow(null, ''),
  createdAt: Joi.date().required(),
});

// Prescription validation schema
export const prescriptionSchema = Joi.object<Prescription>({
  id: Joi.string().uuid().required(),
  consultationId: Joi.string().uuid().required(),
  medication: Joi.string().min(2).max(200).required(),
  dosage: Joi.string().min(1).max(100).required(),
  duration: Joi.string().min(1).max(100).required(),
  instructions: Joi.string().max(1000).required(),
  createdAt: Joi.date().required(),
});

// Audit log validation schema
export const auditLogSchema = Joi.object<AuditLog>({
  id: Joi.string().uuid().required(),
  actorId: Joi.string().uuid().required(),
  action: Joi.string().min(1).max(50).required(),
  resource: Joi.string().min(1).max(100).required(),
  resourceId: Joi.string().uuid().required(),
  oldValues: Joi.object().optional().allow(null),
  newValues: Joi.object().optional().allow(null),
  ipAddress: Joi.string().ip().required(),
  userAgent: Joi.string().max(500).required(),
  createdAt: Joi.date().required(),
});

// Booking request validation schema
export const bookingRequestSchema = Joi.object<BookingRequest>({
  doctorId: Joi.string().uuid().required(),
  slotId: Joi.string().uuid().required(),
  patientId: Joi.string().uuid().required(),
  idempotencyKey: Joi.string().uuid().required(),
});

// User registration validation schema
export const userRegistrationSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(128).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required()
    .messages({
      'string.pattern.base': 'Password must contain at least one lowercase letter, one uppercase letter, one digit, and one special character'
    }),
  role: Joi.string().valid('PATIENT', 'DOCTOR').required(),
  firstName: Joi.string().min(2).max(50).required(),
  lastName: Joi.string().min(2).max(50).required(),
});

// Doctor profile creation schema
export const doctorProfileSchema = Joi.object({
  specialization: Joi.string().min(2).max(100).required(),
  licenseId: Joi.string().min(5).max(50).required(),
  consultationFee: Joi.number().positive().precision(2).required(),
  experience: Joi.number().integer().min(0).max(50).required(),
  bio: Joi.string().max(1000).optional().allow(''),
  qualifications: Joi.array().items(Joi.string().max(200)).optional(),
});

// Availability slot creation schema
export const availabilitySlotCreationSchema = Joi.object({
  startTime: Joi.date().greater('now').required(),
  endTime: Joi.date().greater(Joi.ref('startTime')).required(),
  doctorId: Joi.string().uuid().required(),
});

// Validation helper functions
export class ValidationHelper {
  static validate<T>(schema: Joi.ObjectSchema<T>, data: any): { error?: string; value?: T } {
    const { error, value } = schema.validate(data, { abortEarly: false });
    
    if (error) {
      const errorMessage = error.details.map(detail => detail.message).join(', ');
      return { error: errorMessage };
    }
    
    return { value };
  }

  static validateUser(data: any) {
    return this.validate(userSchema, data);
  }

  static validateDoctor(data: any) {
    return this.validate(doctorSchema, data);
  }

  static validateAvailabilitySlot(data: any) {
    return this.validate(availabilitySlotSchema, data);
  }

  static validateConsultation(data: any) {
    return this.validate(consultationSchema, data);
  }

  static validatePrescription(data: any) {
    return this.validate(prescriptionSchema, data);
  }

  static validateAuditLog(data: any) {
    return this.validate(auditLogSchema, data);
  }

  static validateBookingRequest(data: any) {
    return this.validate(bookingRequestSchema, data);
  }

  static validateUserRegistration(data: any) {
    return this.validate(userRegistrationSchema, data);
  }

  static validateDoctorProfile(data: any) {
    return this.validate(doctorProfileSchema, data);
  }

  static validateAvailabilitySlotCreation(data: any) {
    return this.validate(availabilitySlotCreationSchema, data);
  }
}