"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationHelper = exports.availabilitySlotCreationSchema = exports.doctorProfileSchema = exports.userRegistrationSchema = exports.bookingRequestSchema = exports.auditLogSchema = exports.prescriptionSchema = exports.consultationSchema = exports.availabilitySlotSchema = exports.doctorSchema = exports.userSchema = void 0;
const joi_1 = __importDefault(require("joi"));
// User validation schema
exports.userSchema = joi_1.default.object({
    id: joi_1.default.string().uuid().required(),
    email: joi_1.default.string().email().required(),
    role: joi_1.default.string().valid('PATIENT', 'DOCTOR', 'ADMIN').required(),
    mfaEnabled: joi_1.default.boolean().required(),
    createdAt: joi_1.default.date().required(),
    updatedAt: joi_1.default.date().required(),
});
// Doctor validation schema
exports.doctorSchema = joi_1.default.object({
    userId: joi_1.default.string().uuid().required(),
    specialization: joi_1.default.string().min(2).max(100).required(),
    licenseId: joi_1.default.string().min(5).max(50).required(),
    verificationStatus: joi_1.default.string().valid('PENDING', 'VERIFIED', 'REJECTED').required(),
    consultationFee: joi_1.default.number().positive().precision(2).required(),
    experience: joi_1.default.number().integer().min(0).max(50).required(),
});
// Availability slot validation schema
exports.availabilitySlotSchema = joi_1.default.object({
    id: joi_1.default.string().uuid().required(),
    doctorId: joi_1.default.string().uuid().required(),
    startTime: joi_1.default.date().required(),
    endTime: joi_1.default.date().greater(joi_1.default.ref('startTime')).required(),
    status: joi_1.default.string().valid('AVAILABLE', 'BOOKED', 'BLOCKED').required(),
    version: joi_1.default.number().integer().min(0).required(),
    createdAt: joi_1.default.date().required(),
});
// Consultation validation schema
exports.consultationSchema = joi_1.default.object({
    id: joi_1.default.string().uuid().required(),
    patientId: joi_1.default.string().uuid().required(),
    doctorId: joi_1.default.string().uuid().required(),
    slotId: joi_1.default.string().uuid().required(),
    status: joi_1.default.string().valid('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED').required(),
    scheduledAt: joi_1.default.date().required(),
    completedAt: joi_1.default.date().optional().allow(null),
    notes: joi_1.default.string().max(2000).optional().allow(null, ''),
    createdAt: joi_1.default.date().required(),
});
// Prescription validation schema
exports.prescriptionSchema = joi_1.default.object({
    id: joi_1.default.string().uuid().required(),
    consultationId: joi_1.default.string().uuid().required(),
    medication: joi_1.default.string().min(2).max(200).required(),
    dosage: joi_1.default.string().min(1).max(100).required(),
    duration: joi_1.default.string().min(1).max(100).required(),
    instructions: joi_1.default.string().max(1000).required(),
    createdAt: joi_1.default.date().required(),
});
// Audit log validation schema
exports.auditLogSchema = joi_1.default.object({
    id: joi_1.default.string().uuid().required(),
    actorId: joi_1.default.string().uuid().required(),
    action: joi_1.default.string().min(1).max(50).required(),
    resource: joi_1.default.string().min(1).max(100).required(),
    resourceId: joi_1.default.string().uuid().required(),
    oldValues: joi_1.default.object().optional().allow(null),
    newValues: joi_1.default.object().optional().allow(null),
    ipAddress: joi_1.default.string().ip().required(),
    userAgent: joi_1.default.string().max(500).required(),
    createdAt: joi_1.default.date().required(),
});
// Booking request validation schema
exports.bookingRequestSchema = joi_1.default.object({
    doctorId: joi_1.default.string().uuid().required(),
    slotId: joi_1.default.string().uuid().required(),
    patientId: joi_1.default.string().uuid().required(),
    idempotencyKey: joi_1.default.string().uuid().required(),
});
// User registration validation schema
exports.userRegistrationSchema = joi_1.default.object({
    email: joi_1.default.string().email().required(),
    password: joi_1.default.string().min(8).max(128).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required()
        .messages({
        'string.pattern.base': 'Password must contain at least one lowercase letter, one uppercase letter, one digit, and one special character'
    }),
    role: joi_1.default.string().valid('PATIENT', 'DOCTOR').required(),
    firstName: joi_1.default.string().min(2).max(50).required(),
    lastName: joi_1.default.string().min(2).max(50).required(),
});
// Doctor profile creation schema
exports.doctorProfileSchema = joi_1.default.object({
    specialization: joi_1.default.string().min(2).max(100).required(),
    licenseId: joi_1.default.string().min(5).max(50).required(),
    consultationFee: joi_1.default.number().positive().precision(2).required(),
    experience: joi_1.default.number().integer().min(0).max(50).required(),
    bio: joi_1.default.string().max(1000).optional().allow(''),
    qualifications: joi_1.default.array().items(joi_1.default.string().max(200)).optional(),
});
// Availability slot creation schema
exports.availabilitySlotCreationSchema = joi_1.default.object({
    startTime: joi_1.default.date().greater('now').required(),
    endTime: joi_1.default.date().greater(joi_1.default.ref('startTime')).required(),
    doctorId: joi_1.default.string().uuid().required(),
});
// Validation helper functions
class ValidationHelper {
    static validate(schema, data) {
        const { error, value } = schema.validate(data, { abortEarly: false });
        if (error) {
            const errorMessage = error.details.map(detail => detail.message).join(', ');
            return { error: errorMessage };
        }
        return { value };
    }
    static validateUser(data) {
        return this.validate(exports.userSchema, data);
    }
    static validateDoctor(data) {
        return this.validate(exports.doctorSchema, data);
    }
    static validateAvailabilitySlot(data) {
        return this.validate(exports.availabilitySlotSchema, data);
    }
    static validateConsultation(data) {
        return this.validate(exports.consultationSchema, data);
    }
    static validatePrescription(data) {
        return this.validate(exports.prescriptionSchema, data);
    }
    static validateAuditLog(data) {
        return this.validate(exports.auditLogSchema, data);
    }
    static validateBookingRequest(data) {
        return this.validate(exports.bookingRequestSchema, data);
    }
    static validateUserRegistration(data) {
        return this.validate(exports.userRegistrationSchema, data);
    }
    static validateDoctorProfile(data) {
        return this.validate(exports.doctorProfileSchema, data);
    }
    static validateAvailabilitySlotCreation(data) {
        return this.validate(exports.availabilitySlotCreationSchema, data);
    }
}
exports.ValidationHelper = ValidationHelper;
//# sourceMappingURL=validation.js.map