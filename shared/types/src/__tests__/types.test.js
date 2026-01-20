"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
describe('Type Definitions', () => {
    describe('User interface', () => {
        it('should define User interface correctly', () => {
            const user = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                role: 'PATIENT',
                mfaEnabled: false,
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            expect(user.id).toBeDefined();
            expect(user.email).toBeDefined();
            expect(['PATIENT', 'DOCTOR', 'ADMIN']).toContain(user.role);
            expect(typeof user.mfaEnabled).toBe('boolean');
        });
    });
    describe('Doctor interface', () => {
        it('should define Doctor interface correctly', () => {
            const doctor = {
                userId: '123e4567-e89b-12d3-a456-426614174000',
                specialization: 'Cardiology',
                licenseId: 'MD12345',
                verificationStatus: 'VERIFIED',
                consultationFee: 150.00,
                experience: 10,
            };
            expect(doctor.userId).toBeDefined();
            expect(doctor.specialization).toBeDefined();
            expect(['PENDING', 'VERIFIED', 'REJECTED']).toContain(doctor.verificationStatus);
            expect(typeof doctor.consultationFee).toBe('number');
            expect(typeof doctor.experience).toBe('number');
        });
    });
    describe('AvailabilitySlot interface', () => {
        it('should define AvailabilitySlot interface correctly', () => {
            const slot = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                doctorId: '123e4567-e89b-12d3-a456-426614174001',
                startTime: new Date('2024-01-20T09:00:00Z'),
                endTime: new Date('2024-01-20T10:00:00Z'),
                status: 'AVAILABLE',
                version: 0,
                createdAt: new Date(),
            };
            expect(slot.id).toBeDefined();
            expect(slot.doctorId).toBeDefined();
            expect(['AVAILABLE', 'BOOKED', 'BLOCKED']).toContain(slot.status);
            expect(slot.endTime > slot.startTime).toBe(true);
            expect(typeof slot.version).toBe('number');
        });
    });
    describe('Consultation interface', () => {
        it('should define Consultation interface correctly', () => {
            const consultation = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                patientId: '123e4567-e89b-12d3-a456-426614174001',
                doctorId: '123e4567-e89b-12d3-a456-426614174002',
                slotId: '123e4567-e89b-12d3-a456-426614174003',
                status: 'SCHEDULED',
                scheduledAt: new Date(),
                createdAt: new Date(),
            };
            expect(consultation.id).toBeDefined();
            expect(consultation.patientId).toBeDefined();
            expect(consultation.doctorId).toBeDefined();
            expect(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).toContain(consultation.status);
        });
    });
    describe('Prescription interface', () => {
        it('should define Prescription interface correctly', () => {
            const prescription = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                consultationId: '123e4567-e89b-12d3-a456-426614174001',
                medication: 'Aspirin',
                dosage: '100mg',
                duration: '7 days',
                instructions: 'Take once daily with food',
                createdAt: new Date(),
            };
            expect(prescription.id).toBeDefined();
            expect(prescription.consultationId).toBeDefined();
            expect(prescription.medication).toBeDefined();
            expect(prescription.dosage).toBeDefined();
            expect(prescription.duration).toBeDefined();
            expect(prescription.instructions).toBeDefined();
        });
    });
    describe('AuditLog interface', () => {
        it('should define AuditLog interface correctly', () => {
            const auditLog = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                actorId: '123e4567-e89b-12d3-a456-426614174001',
                action: 'CREATE',
                resource: 'users',
                resourceId: '123e4567-e89b-12d3-a456-426614174002',
                ipAddress: '192.168.1.1',
                userAgent: 'Mozilla/5.0',
                createdAt: new Date(),
            };
            expect(auditLog.id).toBeDefined();
            expect(auditLog.actorId).toBeDefined();
            expect(auditLog.action).toBeDefined();
            expect(auditLog.resource).toBeDefined();
            expect(auditLog.resourceId).toBeDefined();
            expect(auditLog.ipAddress).toBeDefined();
            expect(auditLog.userAgent).toBeDefined();
        });
    });
});
//# sourceMappingURL=types.test.js.map