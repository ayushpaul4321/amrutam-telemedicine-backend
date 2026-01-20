import Joi from 'joi';

// UUID validation pattern
const uuidSchema = Joi.string().uuid().required();
const optionalUuidSchema = Joi.string().uuid().optional();

// Date validation helpers
const futureDateSchema = Joi.date().min('now').required();
const dateSchema = Joi.date().required();

// Booking request validation
export const createBookingSchema = Joi.object({
  doctorId: uuidSchema,
  slotId: uuidSchema,
  patientId: uuidSchema,
  idempotencyKey: Joi.string().min(1).max(255).required(),
  scheduledAt: futureDateSchema,
  notes: Joi.string().max(1000).optional()
});

// Availability slot creation validation
export const createAvailabilitySlotSchema = Joi.object({
  doctorId: uuidSchema,
  startTime: futureDateSchema,
  endTime: futureDateSchema,
  status: Joi.string().valid('AVAILABLE', 'BLOCKED').default('AVAILABLE')
}).custom((value, helpers) => {
  // Validate that endTime is after startTime
  if (value.endTime <= value.startTime) {
    return helpers.error('custom.endTimeBeforeStartTime');
  }
  
  // Validate that the slot duration is reasonable (15 minutes to 4 hours)
  const durationMs = value.endTime.getTime() - value.startTime.getTime();
  const durationMinutes = durationMs / (1000 * 60);
  
  if (durationMinutes < 15) {
    return helpers.error('custom.slotTooShort');
  }
  
  if (durationMinutes > 240) { // 4 hours
    return helpers.error('custom.slotTooLong');
  }
  
  return value;
}, 'Availability slot time validation').messages({
  'custom.endTimeBeforeStartTime': 'End time must be after start time',
  'custom.slotTooShort': 'Availability slot must be at least 15 minutes long',
  'custom.slotTooLong': 'Availability slot cannot be longer than 4 hours'
});

// Availability slot update validation
export const updateAvailabilitySlotSchema = Joi.object({
  status: Joi.string().valid('AVAILABLE', 'BOOKED', 'BLOCKED').optional(),
  version: Joi.number().integer().min(0).required()
});

// Availability query validation
export const availabilityQuerySchema = Joi.object({
  doctorId: optionalUuidSchema,
  specialization: Joi.string().max(100).optional(),
  startDate: dateSchema,
  endDate: dateSchema,
  status: Joi.string().valid('AVAILABLE', 'BOOKED', 'BLOCKED').optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
}).custom((value, helpers) => {
  // Validate that endDate is after startDate
  if (value.endDate <= value.startDate) {
    return helpers.error('custom.endDateBeforeStartDate');
  }
  
  // Validate that the date range is reasonable (max 90 days)
  const rangeDays = (value.endDate.getTime() - value.startDate.getTime()) / (1000 * 60 * 60 * 24);
  if (rangeDays > 90) {
    return helpers.error('custom.dateRangeTooLarge');
  }
  
  return value;
}, 'Availability query validation').messages({
  'custom.endDateBeforeStartDate': 'End date must be after start date',
  'custom.dateRangeTooLarge': 'Date range cannot exceed 90 days'
});

// Booking cancellation validation
export const cancelBookingSchema = Joi.object({
  consultationId: uuidSchema,
  reason: Joi.string().max(500).optional(),
  cancelledBy: uuidSchema
});

// Pagination parameters validation
export const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

// UUID parameter validation (for route params)
export const uuidParamSchema = Joi.object({
  id: uuidSchema
});

// Idempotency key validation
export const idempotencyKeySchema = Joi.string()
  .min(1)
  .max(255)
  .pattern(/^[a-zA-Z0-9\-_]+$/)
  .required()
  .messages({
    'string.pattern.base': 'Idempotency key must contain only alphanumeric characters, hyphens, and underscores'
  });