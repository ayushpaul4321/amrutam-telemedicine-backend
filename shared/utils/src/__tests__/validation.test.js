"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const validation_1 = require("../validation");
describe('ValidationHelper', () => {
    describe('validateUser', () => {
        it('should validate a valid user object', () => {
            const validUser = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                role: 'PATIENT',
                mfaEnabled: false,
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            const result = validation_1.ValidationHelper.validateUser(validUser);
            expect(result.error).toBeUndefined();
            expect(result.value).toBeDefined();
        });
        it('should reject invalid email', () => {
            const invalidUser = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'invalid-email',
                role: 'PATIENT',
                mfaEnabled: false,
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            const result = validation_1.ValidationHelper.validateUser(invalidUser);
            expect(result.error).toBeDefined();
            expect(result.error).toContain('email');
        });
        it('should reject invalid role', () => {
            const invalidUser = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                role: 'INVALID_ROLE',
                mfaEnabled: false,
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            const result = validation_1.ValidationHelper.validateUser(invalidUser);
            expect(result.error).toBeDefined();
            expect(result.error).toContain('role');
        });
    });
    describe('validateDoctor', () => {
        it('should validate a valid doctor object', () => {
            const validDoctor = {
                userId: '123e4567-e89b-12d3-a456-426614174000',
                specialization: 'Cardiology',
                licenseId: 'MD12345',
                verificationStatus: 'VERIFIED',
                consultationFee: 150.00,
                experience: 10,
            };
            const result = validation_1.ValidationHelper.validateDoctor(validDoctor);
            expect(result.error).toBeUndefined();
            expect(result.value).toBeDefined();
        });
        it('should reject negative consultation fee', () => {
            const invalidDoctor = {
                userId: '123e4567-e89b-12d3-a456-426614174000',
                specialization: 'Cardiology',
                licenseId: 'MD12345',
                verificationStatus: 'VERIFIED',
                consultationFee: -50.00,
                experience: 10,
            };
            const result = validation_1.ValidationHelper.validateDoctor(invalidDoctor);
            expect(result.error).toBeDefined();
            expect(result.error).toContain('consultationFee');
        });
        it('should reject invalid verification status', () => {
            const invalidDoctor = {
                userId: '123e4567-e89b-12d3-a456-426614174000',
                specialization: 'Cardiology',
                licenseId: 'MD12345',
                verificationStatus: 'INVALID_STATUS',
                consultationFee: 150.00,
                experience: 10,
            };
            const result = validation_1.ValidationHelper.validateDoctor(invalidDoctor);
            expect(result.error).toBeDefined();
            expect(result.error).toContain('verificationStatus');
        });
    });
    describe('validateAvailabilitySlot', () => {
        it('should validate a valid availability slot', () => {
            const startTime = new Date('2024-01-20T09:00:00Z');
            const endTime = new Date('2024-01-20T10:00:00Z');
            const validSlot = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                doctorId: '123e4567-e89b-12d3-a456-426614174001',
                startTime,
                endTime,
                status: 'AVAILABLE',
                version: 0,
                createdAt: new Date(),
            };
            const result = validation_1.ValidationHelper.validateAvailabilitySlot(validSlot);
            expect(result.error).toBeUndefined();
            expect(result.value).toBeDefined();
        });
        it('should reject slot where end time is before start time', () => {
            const startTime = new Date('2024-01-20T10:00:00Z');
            const endTime = new Date('2024-01-20T09:00:00Z'); // Before start time
            const invalidSlot = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                doctorId: '123e4567-e89b-12d3-a456-426614174001',
                startTime,
                endTime,
                status: 'AVAILABLE',
                version: 0,
                createdAt: new Date(),
            };
            const result = validation_1.ValidationHelper.validateAvailabilitySlot(invalidSlot);
            expect(result.error).toBeDefined();
            expect(result.error).toContain('endTime');
        });
    });
    describe('validateBookingRequest', () => {
        it('should validate a valid booking request', () => {
            const validBooking = {
                doctorId: '123e4567-e89b-12d3-a456-426614174000',
                slotId: '123e4567-e89b-12d3-a456-426614174001',
                patientId: '123e4567-e89b-12d3-a456-426614174002',
                idempotencyKey: '123e4567-e89b-12d3-a456-426614174003',
            };
            const result = validation_1.ValidationHelper.validateBookingRequest(validBooking);
            expect(result.error).toBeUndefined();
            expect(result.value).toBeDefined();
        });
        it('should reject booking request with invalid UUIDs', () => {
            const invalidBooking = {
                doctorId: 'invalid-uuid',
                slotId: '123e4567-e89b-12d3-a456-426614174001',
                patientId: '123e4567-e89b-12d3-a456-426614174002',
                idempotencyKey: '123e4567-e89b-12d3-a456-426614174003',
            };
            const result = validation_1.ValidationHelper.validateBookingRequest(invalidBooking);
            expect(result.error).toBeDefined();
            expect(result.error).toContain('doctorId');
        });
    });
    describe('validateUserRegistration', () => {
        it('should validate a valid user registration', () => {
            const validRegistration = {
                email: 'test@example.com',
                password: 'SecurePass123!',
                role: 'PATIENT',
                firstName: 'John',
                lastName: 'Doe',
            };
            const result = validation_1.ValidationHelper.validateUserRegistration(validRegistration);
            expect(result.error).toBeUndefined();
            expect(result.value).toBeDefined();
        });
        it('should reject weak password', () => {
            const invalidRegistration = {
                email: 'test@example.com',
                password: 'weak',
                role: 'PATIENT',
                firstName: 'John',
                lastName: 'Doe',
            };
            const result = validation_1.ValidationHelper.validateUserRegistration(invalidRegistration);
            expect(result.error).toBeDefined();
            expect(result.error).toContain('Password must contain');
        });
        it('should reject invalid role for registration', () => {
            const invalidRegistration = {
                email: 'test@example.com',
                password: 'SecurePass123!',
                role: 'ADMIN', // Admin role not allowed for registration
                firstName: 'John',
                lastName: 'Doe',
            };
            const result = validation_1.ValidationHelper.validateUserRegistration(invalidRegistration);
            expect(result.error).toBeDefined();
            expect(result.error).toContain('role');
        });
    });
});
//# sourceMappingURL=validation.test.js.map