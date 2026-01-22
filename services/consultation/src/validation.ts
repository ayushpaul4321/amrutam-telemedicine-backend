import Joi from 'joi';
import { 
  CreateConsultationRequest, 
  UpdateConsultationRequest,
  CreatePrescriptionRequest,
  UpdatePrescriptionRequest,
  CompleteConsultationRequest,
  ConsultationQueryRequest,
  PrescriptionQueryRequest
} from './types';

// UUID validation pattern
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Base validation schemas
export const uuidSchema = Joi.string().pattern(uuidPattern).required();
export const optionalUuidSchema = Joi.string().pattern(uuidPattern).optional();

// Consultation validation schemas
export const createConsultationSchema = Joi.object<CreateConsultationRequest>({
  patientId: uuidSchema,
  doctorId: uuidSchema,
  slotId: uuidSchema,
  scheduledAt: Joi.date().iso().required(),
  notes: Joi.string().max(2000).optional(),
  sessionId: Joi.string().max(100).optional(),
  ipAddress: Joi.string().ip().optional(),
  userAgent: Joi.string().max(500).optional()
});

export const updateConsultationSchema = Joi.object<UpdateConsultationRequest>({
  status: Joi.string().valid('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED').optional(),
  notes: Joi.string().max(2000).optional(),
  completedAt: Joi.date().iso().optional(),
  sessionId: Joi.string().max(100).optional(),
  ipAddress: Joi.string().ip().optional(),
  userAgent: Joi.string().max(500).optional()
}).min(1);

export const completeConsultationSchema = Joi.object<CompleteConsultationRequest>({
  consultationId: uuidSchema,
  notes: Joi.string().max(2000).optional(),
  prescriptions: Joi.array().items(
    Joi.object({
      consultationId: uuidSchema,
      medication: Joi.string().min(1).max(200).required(),
      dosage: Joi.string().min(1).max(100).required(),
      duration: Joi.string().min(1).max(100).required(),
      instructions: Joi.string().min(1).max(1000).required(),
      sessionId: Joi.string().max(100).optional(),
      ipAddress: Joi.string().ip().optional(),
      userAgent: Joi.string().max(500).optional()
    })
  ).optional(),
  sessionId: Joi.string().max(100).optional(),
  ipAddress: Joi.string().ip().optional(),
  userAgent: Joi.string().max(500).optional()
});

// Prescription validation schemas
export const createPrescriptionSchema = Joi.object<CreatePrescriptionRequest>({
  consultationId: uuidSchema,
  medication: Joi.string().min(1).max(200).required(),
  dosage: Joi.string().min(1).max(100).required(),
  duration: Joi.string().min(1).max(100).required(),
  instructions: Joi.string().min(1).max(1000).required(),
  sessionId: Joi.string().max(100).optional(),
  ipAddress: Joi.string().ip().optional(),
  userAgent: Joi.string().max(500).optional()
});

export const updatePrescriptionSchema = Joi.object<UpdatePrescriptionRequest>({
  medication: Joi.string().min(1).max(200).optional(),
  dosage: Joi.string().min(1).max(100).optional(),
  duration: Joi.string().min(1).max(100).optional(),
  instructions: Joi.string().min(1).max(1000).optional(),
  sessionId: Joi.string().max(100).optional(),
  ipAddress: Joi.string().ip().optional(),
  userAgent: Joi.string().max(500).optional()
}).min(1);

// Query validation schemas
export const consultationQuerySchema = Joi.object<ConsultationQueryRequest>({
  patientId: optionalUuidSchema,
  doctorId: optionalUuidSchema,
  status: Joi.string().valid('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED').optional(),
  startDate: Joi.date().iso().optional(),
  endDate: Joi.date().iso().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

export const prescriptionQuerySchema = Joi.object<PrescriptionQueryRequest>({
  consultationId: optionalUuidSchema,
  patientId: optionalUuidSchema,
  doctorId: optionalUuidSchema,
  medication: Joi.string().max(200).optional(),
  startDate: Joi.date().iso().optional(),
  endDate: Joi.date().iso().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

// Parameter validation schemas
export const consultationIdParamSchema = Joi.object({
  id: uuidSchema
});

export const prescriptionIdParamSchema = Joi.object({
  id: uuidSchema
});

export const userIdParamSchema = Joi.object({
  userId: uuidSchema
});

// Validation helper functions
export function validateCreateConsultation(data: any): CreateConsultationRequest {
  const { error, value } = createConsultationSchema.validate(data);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value;
}

export function validateUpdateConsultation(data: any): UpdateConsultationRequest {
  const { error, value } = updateConsultationSchema.validate(data);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value;
}

export function validateCompleteConsultation(data: any): CompleteConsultationRequest {
  const { error, value } = completeConsultationSchema.validate(data);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value;
}

export function validateCreatePrescription(data: any): CreatePrescriptionRequest {
  const { error, value } = createPrescriptionSchema.validate(data);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value;
}

export function validateUpdatePrescription(data: any): UpdatePrescriptionRequest {
  const { error, value } = updatePrescriptionSchema.validate(data);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value;
}

export function validateConsultationQuery(data: any): ConsultationQueryRequest {
  const { error, value } = consultationQuerySchema.validate(data);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value;
}

export function validatePrescriptionQuery(data: any): PrescriptionQueryRequest {
  const { error, value } = prescriptionQuerySchema.validate(data);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value;
}

export function validateConsultationId(params: any): string {
  const { error, value } = consultationIdParamSchema.validate(params);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value.id;
}

export function validatePrescriptionId(params: any): string {
  const { error, value } = prescriptionIdParamSchema.validate(params);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value.id;
}

export function validateUserId(params: any): string {
  const { error, value } = userIdParamSchema.validate(params);
  if (error) {
    throw new Error(`Validation error: ${error.details.map(d => d.message).join(', ')}`);
  }
  return value.userId;
}