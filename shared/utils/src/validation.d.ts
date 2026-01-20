import Joi from 'joi';
import { User, Doctor, AvailabilitySlot, Consultation, Prescription, AuditLog, BookingRequest } from '@amrutam/types';
export declare const userSchema: Joi.ObjectSchema<User>;
export declare const doctorSchema: Joi.ObjectSchema<Doctor>;
export declare const availabilitySlotSchema: Joi.ObjectSchema<AvailabilitySlot>;
export declare const consultationSchema: Joi.ObjectSchema<Consultation>;
export declare const prescriptionSchema: Joi.ObjectSchema<Prescription>;
export declare const auditLogSchema: Joi.ObjectSchema<AuditLog>;
export declare const bookingRequestSchema: Joi.ObjectSchema<BookingRequest>;
export declare const userRegistrationSchema: Joi.ObjectSchema<any>;
export declare const doctorProfileSchema: Joi.ObjectSchema<any>;
export declare const availabilitySlotCreationSchema: Joi.ObjectSchema<any>;
export declare class ValidationHelper {
    static validate<T>(schema: Joi.ObjectSchema<T>, data: any): {
        error?: string;
        value?: T;
    };
    static validateUser(data: any): {
        error?: string;
        value?: User | undefined;
    };
    static validateDoctor(data: any): {
        error?: string;
        value?: Doctor | undefined;
    };
    static validateAvailabilitySlot(data: any): {
        error?: string;
        value?: AvailabilitySlot | undefined;
    };
    static validateConsultation(data: any): {
        error?: string;
        value?: Consultation | undefined;
    };
    static validatePrescription(data: any): {
        error?: string;
        value?: Prescription | undefined;
    };
    static validateAuditLog(data: any): {
        error?: string;
        value?: AuditLog | undefined;
    };
    static validateBookingRequest(data: any): {
        error?: string;
        value?: BookingRequest | undefined;
    };
    static validateUserRegistration(data: any): {
        error?: string;
        value?: any;
    };
    static validateDoctorProfile(data: any): {
        error?: string;
        value?: any;
    };
    static validateAvailabilitySlotCreation(data: any): {
        error?: string;
        value?: any;
    };
}
//# sourceMappingURL=validation.d.ts.map