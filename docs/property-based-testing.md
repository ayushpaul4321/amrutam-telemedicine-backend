# Comprehensive Property-Based Testing (PBT) Documentation
## Amrutam Telemedicine Backend Platform

## Table of Contents

1. [Overview](#overview)
2. [What is Property-Based Testing?](#what-is-property-based-testing)
3. [PBT in Healthcare Systems](#pbt-in-healthcare-systems)
4. [Framework and Configuration](#framework-and-configuration)
5. [Property Categories](#property-categories)
6. [Implementation Examples](#implementation-examples)
7. [Advanced Generators](#advanced-generators)
8. [Testing Strategies](#testing-strategies)
9. [Debugging and Troubleshooting](#debugging-and-troubleshooting)
10. [Best Practices](#best-practices)
11. [Integration Patterns](#integration-patterns)
12. [Performance Considerations](#performance-considerations)
13. [Compliance and Audit](#compliance-and-audit)

## Overview

Property-Based Testing (PBT) is a testing methodology that validates software correctness by testing properties that should hold true across all valid inputs, rather than testing specific examples. The Amrutam Telemedicine Platform implements comprehensive property-based testing to ensure system correctness, reliability, and compliance with healthcare regulations.

## What is Property-Based Testing?

Property-Based Testing is a testing approach where:

1. **Properties are defined**: Universal statements about what the system should do
2. **Test data is generated**: Random inputs are automatically generated within defined constraints
3. **Properties are verified**: The system is tested against these properties with many different inputs
4. **Counterexamples are found**: When a property fails, the testing framework provides a minimal failing case
5. **Shrinking occurs**: Failed inputs are automatically reduced to the simplest form that still fails

### Core Concepts

#### Properties vs Examples
- **Example-based testing**: "Given input X, expect output Y"
- **Property-based testing**: "For any valid input, property P should hold"

#### Universal Quantification
Properties use universal quantifiers:
- "For **any** valid user credentials..."
- "For **all** booking requests..."
- "Given **any** consultation data..."

#### Invariants
Properties often express invariants - conditions that must always be true:
- Data integrity constraints
- Business rule enforcement
- Security requirements
- Performance guarantees

### Benefits of Property-Based Testing

- **Comprehensive Coverage**: Tests many more scenarios than manual test cases
- **Bug Discovery**: Often finds edge cases that developers wouldn't think to test
- **Specification Validation**: Properties serve as executable specifications
- **Regression Prevention**: Ensures properties continue to hold as code evolves
- **Documentation**: Properties document the expected behavior of the system
- **Compliance**: Helps ensure regulatory compliance in healthcare systems

## PBT in Healthcare Systems

Healthcare systems have unique requirements that make property-based testing particularly valuable:

### Regulatory Compliance
- **HIPAA Compliance**: Properties ensure PHI is always encrypted and access-controlled
- **FDA Regulations**: Properties validate medical device software behavior
- **Data Integrity**: Properties ensure audit trails are complete and immutable

### Patient Safety
- **Medication Safety**: Properties prevent dangerous drug interactions
- **Dosage Validation**: Properties ensure prescription dosages are within safe ranges
- **Appointment Scheduling**: Properties prevent double-booking and scheduling conflicts

### Data Security
- **Encryption Properties**: All PHI must be encrypted at rest and in transit
- **Access Control**: Properties ensure role-based access is enforced
- **Audit Logging**: Properties guarantee all actions are logged immutably

### Business Continuity
- **Availability Properties**: System must maintain uptime requirements
- **Performance Properties**: Response times must meet SLA requirements
- **Scalability Properties**: System must handle load variations gracefully

## Framework and Configuration

### Testing Framework Stack

**Primary Framework**: fast-check for Node.js/TypeScript services
**Test Runner**: Jest with custom property test configuration
**Minimum Iterations**: 100 iterations per property test (configurable)
**Integration**: Seamless integration with existing Jest test suites

### Project Structure

```
tests/
├── properties/           # Property-based tests
│   ├── auth/            # Authentication properties
│   ├── booking/         # Booking system properties
│   ├── consultation/    # Consultation properties
│   ├── user/           # User management properties
│   └── shared/         # Shared property utilities
├── generators/          # Custom data generators
│   ├── domain/         # Domain-specific generators
│   ├── security/       # Security-focused generators
│   └── healthcare/     # Healthcare-specific generators
└── utils/              # Testing utilities
    ├── fixtures/       # Test fixtures
    ├── mocks/         # Mock implementations
    └── helpers/       # Test helper functions
```

### Configuration Files

#### Jest Configuration for Properties

```javascript
// jest.property.config.js
module.exports = {
  displayName: 'Property Tests',
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/jest.property.setup.js'],
  testMatch: ['**/*.property.test.ts'],
  testTimeout: 60000, // Longer timeout for property tests
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.test.ts',
    '!src/**/*.property.test.ts'
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  }
};
```

#### Fast-check Global Configuration

```typescript
// jest.property.setup.js
import fc from 'fast-check';

// Global configuration for all property tests
fc.configureGlobal({
  numRuns: process.env.PROPERTY_TEST_RUNS ? parseInt(process.env.PROPERTY_TEST_RUNS) : 100,
  verbose: process.env.NODE_ENV === 'development',
  seed: process.env.PROPERTY_TEST_SEED ? parseInt(process.env.PROPERTY_TEST_SEED) : undefined,
  timeout: 30000,
  interruptAfterTimeLimit: 45000,
  markInterruptAsFailure: true
});

// Healthcare-specific test configuration
export const healthcareTestConfig = {
  patientDataCompliance: true,
  hipaaValidation: true,
  auditLogging: true,
  encryptionRequired: true
};
```

## Property Categories

The Amrutam platform implements properties across several critical categories:

### 1. Authentication & Authorization Properties
- **Property 2**: Multi-factor authentication enforcement for healthcare providers
- **Property 3**: Role-based access control validation
- **Property 29**: Session management and timeout handling
- **Property 31**: OAuth2/JWT token validation and refresh

### 2. Booking & Scheduling Properties  
- **Property 4**: Booking performance and response time requirements
- **Property 5**: Concurrent booking prevention and idempotency
- **Property 6**: Event publication and notification guarantees
- **Property 7**: Error handling consistency across booking flows
- **Property 8**: Availability slot creation and management
- **Property 10**: Atomic slot status updates with optimistic locking

### 3. Healthcare Data Properties
- **Property 11**: PHI encryption at rest and in transit
- **Property 14**: Prescription validation and drug interaction checking
- **Property 15**: Medical record integrity and versioning
- **Property 16**: Consultation data completeness and validation

### 4. Audit & Compliance Properties
- **Property 12**: Comprehensive audit logging for all user actions
- **Property 13**: Audit query performance and data retention
- **Property 17**: HIPAA compliance validation
- **Property 18**: Data anonymization and de-identification

### 5. Security Properties
- **Property 1**: User registration with mandatory encryption
- **Property 28**: Comprehensive security controls implementation
- **Property 30**: OWASP security mitigations and vulnerability prevention
- **Property 32**: Rate limiting and DDoS protection

### 6. Performance & Scalability Properties
- **Property 22**: Performance SLA compliance across all endpoints
- **Property 23**: Database query optimization and connection pooling
- **Property 24**: Caching consistency and invalidation
- **Property 25**: Load balancing and failover mechanisms

### 7. Data Integrity Properties
- **Property 26**: Database transaction atomicity and consistency
- **Property 27**: Data validation and sanitization
- **Property 33**: Backup and disaster recovery validation
- **Property 34**: Data migration integrity

### 8. Integration Properties
- **Property 35**: External API integration reliability
- **Property 36**: Message queue processing guarantees
- **Property 37**: Event sourcing and CQRS consistency
- **Property 38**: Microservice communication patterns

## Implementation Examples

### Example 1: Healthcare Data Encryption Property

```typescript
import fc from 'fast-check';
import { PHIEncryptionService } from '../services/phi-encryption.service';
import { ConsultationService } from '../services/consultation.service';

/**
 * Feature: amrutam-telemedicine-backend, Property 11: PHI encryption
 * 
 * For any patient health information, the system should encrypt all PHI data
 * at rest and in transit, ensuring HIPAA compliance and data protection
 */
describe('Property 11: PHI encryption compliance', () => {
  it('should encrypt all PHI data before storage', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          patientId: fc.uuid(),
          medicalHistory: fc.string({ minLength: 10, maxLength: 1000 }),
          symptoms: fc.array(fc.string({ minLength: 3, maxLength: 50 })),
          diagnosis: fc.string({ minLength: 5, maxLength: 200 }),
          medications: fc.array(fc.record({
            name: fc.string({ minLength: 3, maxLength: 50 }),
            dosage: fc.string({ minLength: 2, maxLength: 20 }),
            frequency: fc.constantFrom('daily', 'twice-daily', 'weekly')
          })),
          vitalSigns: fc.record({
            bloodPressure: fc.string(),
            heartRate: fc.nat({ max: 200 }),
            temperature: fc.float({ min: 95.0, max: 110.0 })
          })
        }),
        async (consultationData) => {
          const encryptionService = new PHIEncryptionService();
          const consultationService = new ConsultationService();
          
          // Store consultation data
          const consultationId = await consultationService.createConsultation(consultationData);
          
          // Property: All PHI fields should be encrypted in database
          const rawDbData = await consultationService.getRawDbRecord(consultationId);
          
          // Verify encryption of sensitive fields
          expect(rawDbData.medicalHistory).not.toBe(consultationData.medicalHistory);
          expect(rawDbData.diagnosis).not.toBe(consultationData.diagnosis);
          expect(rawDbData.symptoms).not.toEqual(consultationData.symptoms);
          
          // Property: Encrypted data should be decryptable
          const decryptedData = await consultationService.getConsultation(consultationId);
          expect(decryptedData.medicalHistory).toBe(consultationData.medicalHistory);
          expect(decryptedData.diagnosis).toBe(consultationData.diagnosis);
          expect(decryptedData.symptoms).toEqual(consultationData.symptoms);
          
          // Property: Encryption should use approved algorithms
          const encryptionMetadata = await encryptionService.getEncryptionMetadata(consultationId);
          expect(encryptionMetadata.algorithm).toBe('AES-256-GCM');
          expect(encryptionMetadata.keyVersion).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain encryption during data updates', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          originalData: fc.record({
            patientId: fc.uuid(),
            diagnosis: fc.string({ minLength: 5, maxLength: 200 }),
            notes: fc.string({ minLength: 10, maxLength: 500 })
          }),
          updatedData: fc.record({
            diagnosis: fc.string({ minLength: 5, maxLength: 200 }),
            notes: fc.string({ minLength: 10, maxLength: 500 })
          })
        }),
        async ({ originalData, updatedData }) => {
          const consultationService = new ConsultationService();
          
          // Create original consultation
          const consultationId = await consultationService.createConsultation(originalData);
          
          // Update consultation
          await consultationService.updateConsultation(consultationId, updatedData);
          
          // Property: Updated data should be encrypted
          const rawDbData = await consultationService.getRawDbRecord(consultationId);
          expect(rawDbData.diagnosis).not.toBe(updatedData.diagnosis);
          expect(rawDbData.notes).not.toBe(updatedData.notes);
          
          // Property: Updated data should be retrievable
          const retrievedData = await consultationService.getConsultation(consultationId);
          expect(retrievedData.diagnosis).toBe(updatedData.diagnosis);
          expect(retrievedData.notes).toBe(updatedData.notes);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Example 2: Prescription Safety Property

```typescript
import fc from 'fast-check';
import { PrescriptionService } from '../services/prescription.service';
import { DrugInteractionService } from '../services/drug-interaction.service';

/**
 * Feature: amrutam-telemedicine-backend, Property 14: Prescription validation
 * 
 * For any prescription, the system should validate drug interactions, dosage limits,
 * patient allergies, and contraindications before allowing prescription creation
 */
describe('Property 14: Prescription safety validation', () => {
  it('should prevent dangerous drug interactions', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          patientId: fc.uuid(),
          doctorId: fc.uuid(),
          medications: fc.array(
            fc.record({
              drugId: fc.constantFrom('warfarin', 'aspirin', 'ibuprofen', 'acetaminophen'),
              dosage: fc.nat({ min: 1, max: 1000 }),
              unit: fc.constantFrom('mg', 'ml', 'tablets'),
              frequency: fc.constantFrom('daily', 'twice-daily', 'as-needed')
            }),
            { minLength: 2, maxLength: 5 }
          ),
          patientAllergies: fc.array(fc.string(), { maxLength: 3 }),
          patientConditions: fc.array(
            fc.constantFrom('hypertension', 'diabetes', 'heart-disease', 'kidney-disease')
          )
        }),
        async (prescriptionData) => {
          const prescriptionService = new PrescriptionService();
          const drugInteractionService = new DrugInteractionService();
          
          // Check for known dangerous combinations
          const hasDangerousInteraction = await drugInteractionService.checkInteractions(
            prescriptionData.medications.map(m => m.drugId)
          );
          
          try {
            const prescriptionId = await prescriptionService.createPrescription(prescriptionData);
            
            // Property: If dangerous interaction exists, prescription should be rejected
            if (hasDangerousInteraction.severity === 'SEVERE') {
              fail('Expected prescription to be rejected due to severe drug interaction');
            }
            
            // Property: Created prescription should include safety warnings
            const prescription = await prescriptionService.getPrescription(prescriptionId);
            if (hasDangerousInteraction.severity === 'MODERATE') {
              expect(prescription.warnings).toContain('drug interaction');
            }
            
          } catch (error) {
            // Property: Rejection should provide clear safety reason
            if (hasDangerousInteraction.severity === 'SEVERE') {
              expect(error.message).toContain('drug interaction');
              expect(error.code).toBe('DANGEROUS_INTERACTION');
            } else {
              throw error; // Unexpected rejection
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should validate dosage limits based on patient profile', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          patientId: fc.uuid(),
          patientAge: fc.nat({ min: 1, max: 100 }),
          patientWeight: fc.float({ min: 10, max: 200 }),
          medication: fc.record({
            drugId: fc.constantFrom('acetaminophen', 'ibuprofen', 'morphine'),
            dosage: fc.nat({ min: 1, max: 5000 }),
            unit: fc.constantFrom('mg', 'ml'),
            frequency: fc.constantFrom('daily', 'twice-daily', 'every-4-hours')
          })
        }),
        async ({ patientId, patientAge, patientWeight, medication }) => {
          const prescriptionService = new PrescriptionService();
          
          // Calculate maximum safe dosage for patient
          const maxSafeDosage = await prescriptionService.calculateMaxSafeDosage(
            medication.drugId,
            { age: patientAge, weight: patientWeight }
          );
          
          const prescriptionData = {
            patientId,
            medications: [medication],
            patientProfile: { age: patientAge, weight: patientWeight }
          };
          
          try {
            const prescriptionId = await prescriptionService.createPrescription(prescriptionData);
            
            // Property: Accepted dosage should be within safe limits
            expect(medication.dosage).toBeLessThanOrEqual(maxSafeDosage);
            
            const prescription = await prescriptionService.getPrescription(prescriptionId);
            expect(prescription.medications[0].dosage).toBe(medication.dosage);
            
          } catch (error) {
            // Property: Rejection should occur for unsafe dosages
            expect(medication.dosage).toBeGreaterThan(maxSafeDosage);
            expect(error.code).toBe('DOSAGE_EXCEEDED');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Example 3: Audit Trail Immutability Property

```typescript
import fc from 'fast-check';
import { AuditService } from '../services/audit.service';
import { SecurityAuditService } from '../services/security-audit.service';

/**
 * Feature: amrutam-telemedicine-backend, Property 12: Audit trail immutability
 * 
 * For any user action, the system should create an immutable audit log entry
 * that cannot be modified, deleted, or tampered with after creation
 */
describe('Property 12: Audit trail immutability', () => {
  it('should create immutable audit logs for all actions', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          actorId: fc.uuid(),
          action: fc.constantFrom('CREATE', 'READ', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'),
          resource: fc.constantFrom('patient', 'consultation', 'prescription', 'user'),
          resourceId: fc.uuid(),
          metadata: fc.record({
            ipAddress: fc.ipV4(),
            userAgent: fc.string({ minLength: 10, maxLength: 200 }),
            sessionId: fc.uuid(),
            timestamp: fc.date()
          }),
          sensitiveData: fc.record({
            oldValues: fc.option(fc.object()),
            newValues: fc.option(fc.object())
          })
        }),
        async (auditData) => {
          const auditService = new AuditService();
          const securityAuditService = new SecurityAuditService();
          
          // Create audit log entry
          const auditLogId = await auditService.logAction(auditData);
          
          // Property: Audit log should be created and retrievable
          const originalLog = await auditService.getAuditLog(auditLogId);
          expect(originalLog).toBeDefined();
          expect(originalLog.id).toBe(auditLogId);
          
          // Property: All required fields should be present and correct
          expect(originalLog.actorId).toBe(auditData.actorId);
          expect(originalLog.action).toBe(auditData.action);
          expect(originalLog.resource).toBe(auditData.resource);
          expect(originalLog.resourceId).toBe(auditData.resourceId);
          expect(originalLog.timestamp).toBeDefined();
          
          // Property: Audit log should be immutable - direct modification attempts should fail
          await expect(
            auditService.updateAuditLog(auditLogId, { action: 'MODIFIED' })
          ).rejects.toThrow('Audit logs are immutable');
          
          await expect(
            auditService.deleteAuditLog(auditLogId)
          ).rejects.toThrow('Audit logs cannot be deleted');
          
          // Property: Audit log should remain unchanged after failed modification attempts
          const unchangedLog = await auditService.getAuditLog(auditLogId);
          expect(unchangedLog).toEqual(originalLog);
          
          // Property: Audit log should have cryptographic integrity protection
          const integrityHash = await securityAuditService.calculateIntegrityHash(auditLogId);
          expect(integrityHash).toBeDefined();
          expect(integrityHash.length).toBeGreaterThan(32); // SHA-256 or stronger
          
          // Property: Integrity hash should detect any tampering
          const verificationResult = await securityAuditService.verifyIntegrity(auditLogId);
          expect(verificationResult.isValid).toBe(true);
          expect(verificationResult.tampered).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain audit trail completeness across system operations', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: fc.uuid(),
          operations: fc.array(
            fc.record({
              type: fc.constantFrom('create-patient', 'update-consultation', 'prescribe-medication'),
              resourceData: fc.object(),
              expectedAuditEvents: fc.nat({ min: 1, max: 3 })
            }),
            { minLength: 1, maxLength: 5 }
          )
        }),
        async ({ userId, operations }) => {
          const auditService = new AuditService();
          
          // Record initial audit log count
          const initialCount = await auditService.getAuditLogCount();
          
          // Perform operations
          const operationResults = [];
          for (const operation of operations) {
            const result = await performOperation(operation.type, operation.resourceData, userId);
            operationResults.push(result);
          }
          
          // Property: Each operation should generate expected number of audit events
          const finalCount = await auditService.getAuditLogCount();
          const expectedNewEvents = operations.reduce((sum, op) => sum + op.expectedAuditEvents, 0);
          expect(finalCount - initialCount).toBe(expectedNewEvents);
          
          // Property: All audit events should be linked to the correct user
          const userAuditLogs = await auditService.getAuditLogsByActor(userId);
          const newUserLogs = userAuditLogs.filter(log => 
            log.timestamp > new Date(Date.now() - 60000) // Last minute
          );
          expect(newUserLogs.length).toBe(expectedNewEvents);
          
          // Property: Audit events should maintain chronological order
          const timestamps = newUserLogs.map(log => log.timestamp.getTime());
          const sortedTimestamps = [...timestamps].sort((a, b) => a - b);
          expect(timestamps).toEqual(sortedTimestamps);
        }
      ),
      { numRuns: 50 } // Fewer runs due to complexity
    );
  });
});

async function performOperation(type: string, data: any, userId: string) {
  // Mock implementation of various operations
  switch (type) {
    case 'create-patient':
      return { id: 'patient-123', auditEvents: 1 };
    case 'update-consultation':
      return { id: 'consultation-456', auditEvents: 2 };
    case 'prescribe-medication':
      return { id: 'prescription-789', auditEvents: 3 };
    default:
      throw new Error(`Unknown operation type: ${type}`);
  }
}
```

### Example 1: Booking Concurrency Control

```typescript
import fc from 'fast-check';
import { BookingService } from '../services/booking.service';

/**
 * Feature: amrutam-telemedicine-backend, Property 5: Booking concurrency control
 * 
 * For any booking request with idempotency key, the system should prevent 
 * duplicate bookings through database transactions and ensure only one booking 
 * succeeds when multiple patients attempt to book the same slot simultaneously
 */
describe('Property 5: Booking concurrency control', () => {
  it('should prevent duplicate bookings with idempotency keys', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          slotId: fc.uuid(),
          patientId: fc.uuid(),
          doctorId: fc.uuid(),
          idempotencyKey: fc.uuid()
        }),
        async (bookingData) => {
          const bookingService = new BookingService();
          
          // Make the same booking request twice with same idempotency key
          const [result1, result2] = await Promise.all([
            bookingService.createBooking(bookingData),
            bookingService.createBooking(bookingData)
          ]);
          
          // Property: Only one booking should succeed
          const successCount = [result1, result2].filter(r => r.success).length;
          expect(successCount).toBe(1);
          
          // Property: Both should return the same booking ID
          if (result1.success && result2.success) {
            expect(result1.bookingId).toBe(result2.bookingId);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle concurrent booking attempts for same slot', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          slotId: fc.uuid(),
          patients: fc.array(fc.uuid(), { minLength: 2, maxLength: 5 })
        }),
        async ({ slotId, patients }) => {
          const bookingService = new BookingService();
          
          // Create concurrent booking attempts for the same slot
          const bookingPromises = patients.map(patientId =>
            bookingService.createBooking({
              slotId,
              patientId,
              doctorId: fc.sample(fc.uuid(), 1)[0],
              idempotencyKey: fc.sample(fc.uuid(), 1)[0]
            })
          );
          
          const results = await Promise.all(bookingPromises);
          
          // Property: Only one booking should succeed
          const successfulBookings = results.filter(r => r.success);
          expect(successfulBookings.length).toBe(1);
          
          // Property: Failed bookings should have appropriate error messages
          const failedBookings = results.filter(r => !r.success);
          failedBookings.forEach(booking => {
            expect(booking.error).toContain('slot no longer available');
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Example 2: Audit Logging Properties

```typescript
import fc from 'fast-check';
import { AuditService } from '../services/audit.service';

/**
 * Feature: amrutam-telemedicine-backend, Property 12: Comprehensive audit logging
 * 
 * For any user action, the system should create an immutable audit log entry 
 * containing actor ID, action type, resource, and timestamp
 */
describe('Property 12: Comprehensive audit logging', () => {
  it('should create audit log for any user action', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          actorId: fc.uuid(),
          action: fc.constantFrom('CREATE', 'UPDATE', 'DELETE', 'READ'),
          resource: fc.constantFrom('user', 'booking', 'consultation', 'prescription'),
          resourceId: fc.uuid(),
          oldValues: fc.option(fc.object()),
          newValues: fc.option(fc.object()),
          ipAddress: fc.ipV4(),
          userAgent: fc.string({ minLength: 10, maxLength: 200 })
        }),
        async (auditData) => {
          const auditService = new AuditService();
          
          const auditLogId = await auditService.logAction(auditData);
          
          // Property: Audit log should be created
          expect(auditLogId).toBeDefined();
          
          // Property: Audit log should be retrievable
          const retrievedLog = await auditService.getAuditLog(auditLogId);
          expect(retrievedLog).toBeDefined();
          
          // Property: All required fields should be present
          expect(retrievedLog.actorId).toBe(auditData.actorId);
          expect(retrievedLog.action).toBe(auditData.action);
          expect(retrievedLog.resource).toBe(auditData.resource);
          expect(retrievedLog.resourceId).toBe(auditData.resourceId);
          expect(retrievedLog.timestamp).toBeDefined();
          
          // Property: Audit log should be immutable
          const originalLog = { ...retrievedLog };
          await expect(
            auditService.updateAuditLog(auditLogId, { action: 'MODIFIED' })
          ).rejects.toThrow('Audit logs are immutable');
          
          const unchangedLog = await auditService.getAuditLog(auditLogId);
          expect(unchangedLog).toEqual(originalLog);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Example 3: Authentication Properties

```typescript
import fc from 'fast-check';
import { AuthService } from '../services/auth.service';

/**
 * Feature: amrutam-telemedicine-backend, Property 2: Authentication and authorization
 * 
 * For any user credentials and resource access attempt, the system should validate 
 * credentials using OAuth2/JWT, enforce MFA for doctors, log failed attempts with 
 * rate limiting, and grant access only when permissions are appropriate
 */
describe('Property 2: Authentication and authorization', () => {
  it('should validate JWT tokens correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: fc.uuid(),
          role: fc.constantFrom('PATIENT', 'DOCTOR', 'ADMIN'),
          email: fc.emailAddress()
        }),
        async (userData) => {
          const authService = new AuthService();
          
          // Generate a valid JWT token
          const token = await authService.generateToken(userData);
          
          // Property: Valid token should be verifiable
          const decoded = await authService.verifyToken(token);
          expect(decoded.userId).toBe(userData.userId);
          expect(decoded.role).toBe(userData.role);
          expect(decoded.email).toBe(userData.email);
          
          // Property: Expired token should be rejected
          const expiredToken = await authService.generateToken(userData, { expiresIn: '0s' });
          await expect(authService.verifyToken(expiredToken)).rejects.toThrow('Token expired');
          
          // Property: Malformed token should be rejected
          const malformedToken = token.slice(0, -5) + 'xxxxx';
          await expect(authService.verifyToken(malformedToken)).rejects.toThrow('Invalid token');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should enforce MFA for doctors', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          email: fc.emailAddress(),
          password: fc.string({ minLength: 8 }),
          role: fc.constant('DOCTOR'),
          mfaCode: fc.string({ minLength: 6, maxLength: 6 })
        }),
        async (doctorData) => {
          const authService = new AuthService();
          
          // Property: Doctor login without MFA should be incomplete
          const loginResult = await authService.login(doctorData.email, doctorData.password);
          expect(loginResult.requiresMFA).toBe(true);
          expect(loginResult.accessToken).toBeUndefined();
          
          // Property: Valid MFA code should complete authentication
          const mfaResult = await authService.verifyMFA(loginResult.sessionId, doctorData.mfaCode);
          expect(mfaResult.accessToken).toBeDefined();
          expect(mfaResult.user.role).toBe('DOCTOR');
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

## Advanced Generators

### Healthcare-Specific Generators

```typescript
// generators/healthcare.generators.ts
import fc from 'fast-check';

// Medical condition generators
export const medicalConditionArbitrary = fc.constantFrom(
  'hypertension', 'diabetes-type-1', 'diabetes-type-2', 'asthma', 
  'heart-disease', 'kidney-disease', 'liver-disease', 'cancer',
  'depression', 'anxiety', 'arthritis', 'osteoporosis'
);

// Drug name generators with realistic pharmaceutical names
export const drugNameArbitrary = fc.constantFrom(
  'acetaminophen', 'ibuprofen', 'aspirin', 'warfarin', 'metformin',
  'lisinopril', 'amlodipine', 'atorvastatin', 'omeprazole', 'levothyroxine',
  'metoprolol', 'hydrochlorothiazide', 'prednisone', 'amoxicillin'
);

// Dosage generators with realistic medical dosages
export const dosageArbitrary = fc.record({
  amount: fc.nat({ min: 1, max: 1000 }),
  unit: fc.constantFrom('mg', 'ml', 'mcg', 'g', 'tablets', 'capsules'),
  frequency: fc.constantFrom(
    'once-daily', 'twice-daily', 'three-times-daily', 'four-times-daily',
    'every-4-hours', 'every-6-hours', 'every-8-hours', 'as-needed',
    'before-meals', 'after-meals', 'at-bedtime'
  ),
  duration: fc.record({
    value: fc.nat({ min: 1, max: 90 }),
    unit: fc.constantFrom('days', 'weeks', 'months')
  })
});

// Vital signs generators with medically realistic ranges
export const vitalSignsArbitrary = fc.record({
  bloodPressure: fc.record({
    systolic: fc.nat({ min: 80, max: 200 }),
    diastolic: fc.nat({ min: 50, max: 120 })
  }),
  heartRate: fc.nat({ min: 40, max: 150 }),
  temperature: fc.float({ min: 95.0, max: 108.0 }),
  respiratoryRate: fc.nat({ min: 8, max: 30 }),
  oxygenSaturation: fc.nat({ min: 85, max: 100 }),
  weight: fc.float({ min: 30, max: 300 }), // kg
  height: fc.float({ min: 100, max: 220 }) // cm
});

// Patient demographics with realistic constraints
export const patientDemographicsArbitrary = fc.record({
  age: fc.nat({ min: 0, max: 120 }),
  gender: fc.constantFrom('male', 'female', 'other', 'prefer-not-to-say'),
  ethnicity: fc.constantFrom(
    'caucasian', 'african-american', 'hispanic', 'asian', 
    'native-american', 'pacific-islander', 'other'
  ),
  language: fc.constantFrom('english', 'spanish', 'french', 'mandarin', 'hindi'),
  emergencyContact: fc.record({
    name: fc.fullName(),
    relationship: fc.constantFrom('spouse', 'parent', 'child', 'sibling', 'friend'),
    phone: fc.phoneNumber()
  })
});
```

### Security-Focused Generators

```typescript
// generators/security.generators.ts
import fc from 'fast-check';

// Generate realistic but safe test credentials
export const credentialsArbitrary = fc.record({
  email: fc.emailAddress(),
  password: fc.string({ minLength: 12, maxLength: 128 })
    .filter(pwd => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/.test(pwd)),
  mfaSecret: fc.string({ minLength: 32, maxLength: 32 }),
  recoveryCode: fc.array(fc.string({ minLength: 8, maxLength: 8 }), { minLength: 8, maxLength: 8 })
});

// Generate various attack vectors for security testing
export const maliciousInputArbitrary = fc.oneof(
  // SQL injection attempts
  fc.constantFrom(
    "'; DROP TABLE users; --",
    "' OR '1'='1",
    "'; UPDATE users SET role='admin'; --"
  ),
  // XSS attempts
  fc.constantFrom(
    "<script>alert('xss')</script>",
    "javascript:alert('xss')",
    "<img src=x onerror=alert('xss')>"
  ),
  // Path traversal attempts
  fc.constantFrom(
    "../../../etc/passwd",
    "..\\..\\..\\windows\\system32\\config\\sam",
    "....//....//....//etc/passwd"
  )
);

// Generate realistic session data
export const sessionArbitrary = fc.record({
  sessionId: fc.uuid(),
  userId: fc.uuid(),
  role: fc.constantFrom('PATIENT', 'DOCTOR', 'ADMIN', 'NURSE'),
  permissions: fc.array(
    fc.constantFrom(
      'read:patients', 'write:patients', 'read:consultations', 
      'write:consultations', 'read:prescriptions', 'write:prescriptions',
      'admin:users', 'admin:system'
    )
  ),
  ipAddress: fc.ipV4(),
  userAgent: fc.string({ minLength: 20, maxLength: 200 }),
  createdAt: fc.date({ min: new Date(Date.now() - 86400000) }),
  expiresAt: fc.date({ min: new Date(), max: new Date(Date.now() + 86400000) }),
  mfaVerified: fc.boolean(),
  lastActivity: fc.date({ min: new Date(Date.now() - 3600000) })
});
```

## Testing Strategies

### Metamorphic Testing

Metamorphic testing validates relationships between different inputs and outputs:

```typescript
describe('Metamorphic Properties', () => {
  it('should maintain search result ordering relationships', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          query: fc.string({ minLength: 3, maxLength: 50 }),
          filters: fc.record({
            specialty: fc.option(fc.constantFrom('cardiology', 'dermatology')),
            availability: fc.option(fc.constantFrom('today', 'this-week')),
            rating: fc.option(fc.nat({ min: 1, max: 5 }))
          })
        }),
        async ({ query, filters }) => {
          const searchService = new DoctorSearchService();
          
          // Search with base filters
          const baseResults = await searchService.search(query, filters);
          
          // Search with more restrictive filters
          const restrictiveFilters = {
            ...filters,
            rating: Math.max(filters.rating || 1, 4) // Higher rating requirement
          };
          const restrictiveResults = await searchService.search(query, restrictiveFilters);
          
          // Metamorphic property: More restrictive search should return subset
          expect(restrictiveResults.length).toBeLessThanOrEqual(baseResults.length);
          
          // All restrictive results should be in base results
          restrictiveResults.forEach(restrictiveResult => {
            expect(baseResults.some(baseResult => 
              baseResult.id === restrictiveResult.id
            )).toBe(true);
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Model-Based Testing

Compare optimized implementation against a simple reference model:

```typescript
describe('Model-Based Properties', () => {
  it('should match reference implementation for appointment scheduling', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          doctorSchedule: fc.array(
            fc.record({
              date: fc.date({ min: new Date(), max: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }),
              startTime: fc.constantFrom('09:00', '10:00', '14:00', '15:00'),
              endTime: fc.constantFrom('12:00', '13:00', '17:00', '18:00'),
              slotDuration: fc.constantFrom(15, 30, 60)
            }),
            { minLength: 1, maxLength: 5 }
          ),
          existingBookings: fc.array(
            fc.record({
              startTime: fc.date(),
              endTime: fc.date(),
              status: fc.constantFrom('CONFIRMED', 'CANCELLED')
            }),
            { maxLength: 10 }
          )
        }),
        async ({ doctorSchedule, existingBookings }) => {
          const optimizedScheduler = new OptimizedSchedulingService();
          const referenceScheduler = new ReferenceSchedulingService();
          
          // Generate available slots using both implementations
          const optimizedSlots = await optimizedScheduler.generateAvailableSlots(
            doctorSchedule, existingBookings
          );
          const referenceSlots = await referenceScheduler.generateAvailableSlots(
            doctorSchedule, existingBookings
          );
          
          // Property: Both implementations should produce same results
          expect(optimizedSlots.length).toBe(referenceSlots.length);
          
          // Sort both arrays for comparison
          const sortedOptimized = optimizedSlots.sort((a, b) => a.startTime - b.startTime);
          const sortedReference = referenceSlots.sort((a, b) => a.startTime - b.startTime);
          
          sortedOptimized.forEach((slot, index) => {
            expect(slot.startTime).toEqual(sortedReference[index].startTime);
            expect(slot.endTime).toEqual(sortedReference[index].endTime);
          });
        }
      ),
      { numRuns: 50 }
    );
  });
});
```

### Stateful Testing

Test sequences of operations to validate state transitions:

```typescript
describe('Stateful Properties', () => {
  it('should maintain consultation state consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.oneof(
            fc.record({ type: fc.constant('start'), doctorId: fc.uuid(), patientId: fc.uuid() }),
            fc.record({ type: fc.constant('addNote'), note: fc.string({ minLength: 10 }) }),
            fc.record({ type: fc.constant('prescribe'), medication: drugNameArbitrary }),
            fc.record({ type: fc.constant('complete') }),
            fc.record({ type: fc.constant('cancel'), reason: fc.string() })
          ),
          { minLength: 1, maxLength: 10 }
        ),
        async (operations) => {
          const consultationService = new ConsultationService();
          let consultationId: string | null = null;
          let expectedState = 'NOT_STARTED';
          
          for (const operation of operations) {
            try {
              switch (operation.type) {
                case 'start':
                  if (expectedState === 'NOT_STARTED') {
                    consultationId = await consultationService.startConsultation(
                      operation.doctorId, operation.patientId
                    );
                    expectedState = 'IN_PROGRESS';
                  }
                  break;
                  
                case 'addNote':
                  if (expectedState === 'IN_PROGRESS' && consultationId) {
                    await consultationService.addNote(consultationId, operation.note);
                  }
                  break;
                  
                case 'prescribe':
                  if (expectedState === 'IN_PROGRESS' && consultationId) {
                    await consultationService.addPrescription(consultationId, operation.medication);
                  }
                  break;
                  
                case 'complete':
                  if (expectedState === 'IN_PROGRESS' && consultationId) {
                    await consultationService.completeConsultation(consultationId);
                    expectedState = 'COMPLETED';
                  }
                  break;
                  
                case 'cancel':
                  if (expectedState === 'IN_PROGRESS' && consultationId) {
                    await consultationService.cancelConsultation(consultationId, operation.reason);
                    expectedState = 'CANCELLED';
                  }
                  break;
              }
              
              // Property: Actual state should match expected state
              if (consultationId) {
                const consultation = await consultationService.getConsultation(consultationId);
                expect(consultation.status).toBe(expectedState);
              }
              
            } catch (error) {
              // Property: Errors should only occur for invalid state transitions
              expect(['COMPLETED', 'CANCELLED'].includes(expectedState) || consultationId === null).toBe(true);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

## Performance Considerations

### Load Testing Properties

```typescript
describe('Performance Properties', () => {
  it('should maintain response times under load', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          concurrentRequests: fc.nat({ min: 10, max: 100 }),
          requestType: fc.constantFrom('search-doctors', 'book-appointment', 'get-history')
        }),
        async ({ concurrentRequests, requestType }) => {
          const startTime = Date.now();
          
          // Generate concurrent requests
          const requests = Array(concurrentRequests).fill(null).map(() => 
            makeRequest(requestType)
          );
          
          const results = await Promise.all(requests);
          const endTime = Date.now();
          
          const averageResponseTime = (endTime - startTime) / concurrentRequests;
          
          // Property: Average response time should be under SLA
          expect(averageResponseTime).toBeLessThan(2000); // 2 seconds
          
          // Property: All requests should succeed
          const successfulRequests = results.filter(r => r.success);
          expect(successfulRequests.length).toBe(concurrentRequests);
        }
      ),
      { numRuns: 20 } // Fewer runs for performance tests
    );
  });
});

async function makeRequest(type: string) {
  // Mock implementation
  const delay = Math.random() * 1000; // Random delay up to 1 second
  await new Promise(resolve => setTimeout(resolve, delay));
  return { success: true, responseTime: delay };
}
```

### Memory Usage Properties

```typescript
describe('Memory Properties', () => {
  it('should not leak memory during bulk operations', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          operationCount: fc.nat({ min: 100, max: 1000 }),
          dataSize: fc.nat({ min: 1000, max: 10000 }) // bytes per operation
        }),
        async ({ operationCount, dataSize }) => {
          const initialMemory = process.memoryUsage().heapUsed;
          
          // Perform bulk operations
          const bulkService = new BulkOperationService();
          await bulkService.processBulkData(operationCount, dataSize);
          
          // Force garbage collection if available
          if (global.gc) {
            global.gc();
          }
          
          const finalMemory = process.memoryUsage().heapUsed;
          const memoryIncrease = finalMemory - initialMemory;
          
          // Property: Memory increase should be reasonable
          const expectedMaxIncrease = operationCount * dataSize * 0.1; // 10% overhead
          expect(memoryIncrease).toBeLessThan(expectedMaxIncrease);
        }
      ),
      { numRuns: 10 } // Fewer runs for memory tests
    );
  });
});
```

## Compliance and Audit

### HIPAA Compliance Properties

```typescript
describe('HIPAA Compliance Properties', () => {
  it('should maintain PHI access controls', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          requester: sessionArbitrary,
          patientId: fc.uuid(),
          requestedData: fc.constantFrom('medical-history', 'prescriptions', 'lab-results')
        }),
        async ({ requester, patientId, requestedData }) => {
          const phiService = new PHIAccessService();
          
          try {
            const data = await phiService.getPatientData(patientId, requestedData, requester);
            
            // Property: Access should only be granted to authorized users
            expect(['DOCTOR', 'NURSE'].includes(requester.role) || 
                   requester.userId === patientId).toBe(true);
            
            // Property: All access should be logged
            const accessLog = await phiService.getAccessLog(patientId, requester.userId);
            expect(accessLog.length).toBeGreaterThan(0);
            
            // Property: Data should be properly anonymized for unauthorized access
            if (!['DOCTOR', 'NURSE'].includes(requester.role) && requester.userId !== patientId) {
              expect(data.personalIdentifiers).toBeUndefined();
            }
            
          } catch (error) {
            // Property: Unauthorized access should be denied
            expect(['PATIENT', 'ADMIN'].includes(requester.role) && 
                   requester.userId !== patientId).toBe(true);
            expect(error.code).toBe('UNAUTHORIZED_PHI_ACCESS');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Audit Trail Properties

```typescript
describe('Audit Trail Properties', () => {
  it('should maintain complete audit chain', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            userId: fc.uuid(),
            action: fc.constantFrom('CREATE', 'READ', 'UPDATE', 'DELETE'),
            resource: fc.constantFrom('patient', 'consultation', 'prescription'),
            resourceId: fc.uuid()
          }),
          { minLength: 5, maxLength: 20 }
        ),
        async (operations) => {
          const auditService = new AuditService();
          
          // Perform operations
          for (const operation of operations) {
            await auditService.logAction(operation);
          }
          
          // Property: All operations should be in audit trail
          const auditTrail = await auditService.getAuditTrail();
          expect(auditTrail.length).toBeGreaterThanOrEqual(operations.length);
          
          // Property: Audit trail should be chronologically ordered
          const timestamps = auditTrail.map(entry => entry.timestamp.getTime());
          const sortedTimestamps = [...timestamps].sort((a, b) => a - b);
          expect(timestamps).toEqual(sortedTimestamps);
          
          // Property: Each operation should have corresponding audit entry
          operations.forEach(operation => {
            const auditEntry = auditTrail.find(entry => 
              entry.userId === operation.userId &&
              entry.action === operation.action &&
              entry.resource === operation.resource &&
              entry.resourceId === operation.resourceId
            );
            expect(auditEntry).toBeDefined();
          });
        }
      ),
      { numRuns: 50 }
    );
  });
});
```

### Custom Generators for Domain Objects

```typescript
// User generators
const userArbitrary = fc.record({
  id: fc.uuid(),
  email: fc.emailAddress(),
  role: fc.constantFrom('PATIENT', 'DOCTOR', 'ADMIN'),
  mfaEnabled: fc.boolean(),
  createdAt: fc.date(),
  updatedAt: fc.date()
});

// Booking generators
const bookingArbitrary = fc.record({
  id: fc.uuid(),
  patientId: fc.uuid(),
  doctorId: fc.uuid(),
  slotId: fc.uuid(),
  status: fc.constantFrom('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'),
  scheduledAt: fc.date({ min: new Date() }),
  idempotencyKey: fc.uuid()
});

// Availability slot generators
const availabilitySlotArbitrary = fc.record({
  id: fc.uuid(),
  doctorId: fc.uuid(),
  startTime: fc.date({ min: new Date() }),
  endTime: fc.date({ min: new Date(Date.now() + 3600000) }), // 1 hour later
  status: fc.constantFrom('AVAILABLE', 'BOOKED', 'BLOCKED'),
  version: fc.nat()
});
```

### Smart Generators for Business Logic

```typescript
// Generate valid booking scenarios
const validBookingScenario = fc.record({
  doctor: userArbitrary.filter(u => u.role === 'DOCTOR'),
  patient: userArbitrary.filter(u => u.role === 'PATIENT'),
  availableSlot: availabilitySlotArbitrary.filter(s => s.status === 'AVAILABLE')
}).map(({ doctor, patient, availableSlot }) => ({
  doctorId: doctor.id,
  patientId: patient.id,
  slotId: availableSlot.id,
  idempotencyKey: fc.sample(fc.uuid(), 1)[0]
}));

// Generate concurrent access scenarios
const concurrentAccessScenario = fc.record({
  resource: fc.uuid(),
  users: fc.array(fc.uuid(), { minLength: 2, maxLength: 10 }),
  actions: fc.array(fc.constantFrom('READ', 'write', 'delete'), { minLength: 2, maxLength: 10 })
});
```

## Property Test Configuration

### Jest Configuration

```javascript
// jest.config.js
module.exports = {
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testMatch: ['**/*.property.test.ts'],
  testTimeout: 30000, // Longer timeout for property tests
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.test.ts',
    '!src/**/*.property.test.ts'
  ]
};
```

### Fast-check Configuration

```typescript
// jest.setup.js
import fc from 'fast-check';

// Global configuration for all property tests
fc.configureGlobal({
  numRuns: 100,
  verbose: true,
  seed: process.env.PROPERTY_TEST_SEED ? parseInt(process.env.PROPERTY_TEST_SEED) : undefined
});
```

## Running Property Tests

### Command Line Usage

```bash
# Run all property tests
npm run test:properties

# Run property tests with specific seed for reproducibility
PROPERTY_TEST_SEED=12345 npm run test:properties

# Run property tests with more iterations
PROPERTY_TEST_RUNS=1000 npm run test:properties

# Run property tests for specific service
npm run test:properties -- --testPathPattern=booking
```

### CI/CD Integration

```yaml
# .github/workflows/property-tests.yml
name: Property-Based Tests

on: [push, pull_request]

jobs:
  property-tests:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        
    - name: Install dependencies
      run: npm ci
      
    - name: Run property tests
      run: npm run test:properties
      env:
        PROPERTY_TEST_RUNS: 200
        
    - name: Upload test results
      if: failure()
      uses: actions/upload-artifact@v3
      with:
        name: property-test-failures
        path: test-results/
```

## Debugging and Troubleshooting

### Understanding Counterexamples

When a property test fails, fast-check provides a minimal counterexample:

```typescript
// Example failure output
Property failed after 1 runs with seed=1234567890:
Counterexample: {
  "slotId": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  "doctorId": "6ba7b811-9dad-11d1-80b4-00c04fd430c8",
  "idempotencyKey": "duplicate-key"
}

Error: Expected only one booking to succeed, but got 2 successful bookings
```

### Reproducing Failures

```typescript
// Use the seed to reproduce the exact failure
it('should reproduce specific failure', async () => {
  const seed = 1234567890;
  
  await fc.assert(
    fc.asyncProperty(
      bookingArbitrary,
      async (bookingData) => {
        // Test logic here
      }
    ),
    { seed, numRuns: 1 }
  );
});
```

### Advanced Debugging Techniques

```typescript
// Add logging to understand test execution
it('should debug property execution', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        patientId: fc.uuid(),
        symptoms: fc.array(fc.string(), { minLength: 1, maxLength: 5 })
      }),
      async (data) => {
        console.log('Testing with data:', JSON.stringify(data, null, 2));
        
        const result = await consultationService.analyzeSymptoms(data);
        
        console.log('Analysis result:', result);
        
        // Property assertion
        expect(result.confidence).toBeGreaterThan(0);
        expect(result.confidence).toBeLessThanOrEqual(1);
      }
    ),
    { 
      numRuns: 10,
      verbose: true // Enable verbose output
    }
  );
});

// Use fc.pre() to add preconditions
it('should test with preconditions', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        age: fc.nat({ max: 120 }),
        medication: drugNameArbitrary,
        dosage: fc.nat({ min: 1, max: 1000 })
      }),
      async (data) => {
        // Precondition: Skip test for invalid combinations
        fc.pre(data.age >= 18 || data.medication !== 'warfarin');
        
        const result = await prescriptionService.validatePrescription(data);
        expect(result.isValid).toBeDefined();
      }
    ),
    { numRuns: 100 }
  );
});
```

### Shrinking Process

Fast-check automatically shrinks counterexamples to find the minimal failing case:

```typescript
// Original failing input (complex)
{
  "slotId": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  "doctorId": "6ba7b811-9dad-11d1-80b4-00c04fd430c8",
  "scheduledAt": "2024-12-15T14:30:00.000Z",
  "notes": "Very long consultation notes...",
  "metadata": { /* complex object */ }
}

// Shrunk failing input (minimal)
{
  "slotId": "00000000-0000-0000-0000-000000000000",
  "patientId": "00000000-0000-0000-0000-000000000001",
  "doctorId": "00000000-0000-0000-0000-000000000002",
  "scheduledAt": "1970-01-01T00:00:00.000Z"
}
```

## Best Practices

### 1. Property Design

- **Focus on invariants**: Test properties that should always hold
- **Use universal quantifiers**: Properties should work for "any" valid input
- **Avoid implementation details**: Test behavior, not implementation
- **Make properties independent**: Each property should test one concern
- **Express business rules**: Properties should reflect real business requirements

### 2. Generator Design

- **Generate realistic data**: Use domain-appropriate generators
- **Include edge cases**: Ensure generators can produce boundary values
- **Maintain relationships**: Respect foreign key constraints and business rules
- **Use smart generators**: Create generators that produce valid business scenarios
- **Avoid bias**: Ensure generators produce diverse, representative data

### 3. Test Organization

- **Group by feature**: Organize property tests by business feature
- **Clear naming**: Use descriptive names that explain what property is being tested
- **Document properties**: Include comments explaining the property being tested
- **Reference requirements**: Link each property to specific requirements
- **Separate concerns**: Keep different types of properties in separate test files

### 4. Performance Considerations

- **Reasonable iteration counts**: Balance thoroughness with execution time
- **Efficient generators**: Avoid expensive operations in generators
- **Parallel execution**: Run property tests in parallel when possible
- **Resource cleanup**: Ensure tests clean up resources properly
- **Monitor test duration**: Set appropriate timeouts for complex properties

### 5. Healthcare-Specific Best Practices

- **Patient safety first**: Properties should validate safety-critical functionality
- **Compliance validation**: Ensure properties check regulatory requirements
- **Data privacy**: Properties should validate PHI protection mechanisms
- **Audit completeness**: Properties should verify audit trail integrity
- **Error handling**: Properties should validate graceful error handling

## Integration Patterns

### With Unit Tests

Property-based tests complement traditional unit tests:

```typescript
describe('BookingService', () => {
  // Traditional unit tests for specific scenarios
  describe('unit tests', () => {
    it('should create booking with valid data', async () => {
      const bookingData = {
        slotId: 'slot-123',
        patientId: 'patient-456',
        doctorId: 'doctor-789'
      };
      
      const result = await bookingService.createBooking(bookingData);
      expect(result.success).toBe(true);
    });
    
    it('should reject booking for unavailable slot', async () => {
      const bookingData = {
        slotId: 'unavailable-slot',
        patientId: 'patient-456',
        doctorId: 'doctor-789'
      };
      
      await expect(bookingService.createBooking(bookingData))
        .rejects.toThrow('Slot not available');
    });
  });
  
  // Property-based tests for general behavior
  describe('property tests', () => {
    it('should maintain booking invariants', async () => {
      await fc.assert(
        fc.asyncProperty(
          validBookingScenario,
          async (bookingData) => {
            const result = await bookingService.createBooking(bookingData);
            
            // Property: Successful bookings should have valid IDs
            if (result.success) {
              expect(result.bookingId).toBeDefined();
              expect(typeof result.bookingId).toBe('string');
            }
          }
        ),
        { numRuns: 100 }
      );
    });
    
    it('should handle concurrent bookings correctly', async () => {
      await fc.assert(
        fc.asyncProperty(
          concurrentBookingScenario,
          async (scenario) => {
            // Property test logic
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
```

### With Integration Tests

```typescript
describe('End-to-End Booking Flow', () => {
  describe('integration tests', () => {
    it('should complete full booking workflow', async () => {
      // Specific integration test
    });
  });
  
  describe('property-based integration tests', () => {
    it('should maintain data consistency across services', async () => {
      await fc.assert(
        fc.asyncProperty(
          fullBookingScenario,
          async (scenario) => {
            // Test cross-service consistency
          }
        ),
        { numRuns: 20 }
      );
    });
  });
});
```

### CI/CD Integration

```yaml
# .github/workflows/comprehensive-testing.yml
name: Comprehensive Testing

on: [push, pull_request]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Install dependencies
        run: npm ci
      - name: Run unit tests
        run: npm run test:unit

  property-tests:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        test-suite: [auth, booking, consultation, prescription, audit]
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Install dependencies
        run: npm ci
      - name: Run property tests
        run: npm run test:properties -- --testPathPattern=${{ matrix.test-suite }}
        env:
          PROPERTY_TEST_RUNS: 200
          PROPERTY_TEST_TIMEOUT: 60000

  performance-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Install dependencies
        run: npm ci
      - name: Run performance property tests
        run: npm run test:properties:performance
        env:
          PROPERTY_TEST_RUNS: 50

  compliance-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Install dependencies
        run: npm ci
      - name: Run compliance property tests
        run: npm run test:properties:compliance
        env:
          PROPERTY_TEST_RUNS: 100
```

## Running Property Tests

### Command Line Usage

```bash
# Run all property tests
npm run test:properties

# Run property tests with specific seed for reproducibility
PROPERTY_TEST_SEED=12345 npm run test:properties

# Run property tests with more iterations
PROPERTY_TEST_RUNS=1000 npm run test:properties

# Run property tests for specific service
npm run test:properties -- --testPathPattern=booking

# Run property tests with verbose output
npm run test:properties -- --verbose

# Run property tests with coverage
npm run test:properties -- --coverage

# Run only failing property tests
npm run test:properties -- --onlyFailures

# Run property tests in watch mode
npm run test:properties -- --watch
```

### Package.json Scripts

```json
{
  "scripts": {
    "test": "jest",
    "test:unit": "jest --testPathIgnorePatterns=property",
    "test:properties": "jest --testPathPattern=property --config=jest.property.config.js",
    "test:properties:auth": "jest --testPathPattern=auth.*property",
    "test:properties:booking": "jest --testPathPattern=booking.*property",
    "test:properties:consultation": "jest --testPathPattern=consultation.*property",
    "test:properties:performance": "jest --testPathPattern=performance.*property",
    "test:properties:compliance": "jest --testPathPattern=compliance.*property",
    "test:properties:watch": "jest --testPathPattern=property --watch",
    "test:properties:coverage": "jest --testPathPattern=property --coverage",
    "test:all": "npm run test:unit && npm run test:properties"
  }
}
```

## Conclusion

Property-Based Testing provides a powerful complement to traditional testing approaches in the Amrutam Telemedicine Platform. By defining and testing universal properties, we can:

- **Catch edge cases** that manual testing might miss
- **Provide executable specifications** for system behavior
- **Ensure correctness** across a wide range of inputs
- **Build confidence** in system reliability and robustness
- **Validate compliance** with healthcare regulations
- **Improve code quality** through comprehensive testing

### Key Benefits for Healthcare Systems

1. **Patient Safety**: Properties ensure critical safety checks are always enforced
2. **Regulatory Compliance**: Automated validation of HIPAA and other healthcare regulations
3. **Data Integrity**: Comprehensive validation of medical data handling
4. **Security Assurance**: Thorough testing of security controls and access patterns
5. **Performance Reliability**: Validation of system performance under various conditions

### Implementation Roadmap

1. **Phase 1**: Implement core authentication and authorization properties
2. **Phase 2**: Add booking and scheduling properties
3. **Phase 3**: Implement healthcare data and prescription properties
4. **Phase 4**: Add audit and compliance properties
5. **Phase 5**: Implement performance and security properties

The comprehensive property test suite helps ensure that the Amrutam Telemedicine Platform meets its correctness requirements, maintains high quality as it evolves, and provides safe, reliable healthcare services to patients and providers.

### Understanding Counterexamples

When a property test fails, fast-check provides a minimal counterexample:

```typescript
// Example failure output
Property failed after 1 runs with seed=1234567890:
Counterexample: {
  "slotId": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  "doctorId": "6ba7b811-9dad-11d1-80b4-00c04fd430c8",
  "idempotencyKey": "duplicate-key"
}

Error: Expected only one booking to succeed, but got 2 successful bookings
```

### Reproducing Failures

```typescript
// Use the seed to reproduce the exact failure
it('should reproduce specific failure', async () => {
  const seed = 1234567890;
  
  await fc.assert(
    fc.asyncProperty(
      bookingArbitrary,
      async (bookingData) => {
        // Test logic here
      }
    ),
    { seed, numRuns: 1 }
  );
});
```

### Shrinking Process

Fast-check automatically shrinks counterexamples to find the minimal failing case:

```typescript
// Original failing input (complex)
{
  "slotId": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  "doctorId": "6ba7b811-9dad-11d1-80b4-00c04fd430c8",
  "scheduledAt": "2024-12-15T14:30:00.000Z",
  "notes": "Very long consultation notes...",
  "metadata": { /* complex object */ }
}

// Shrunk failing input (minimal)
{
  "slotId": "00000000-0000-0000-0000-000000000000",
  "patientId": "00000000-0000-0000-0000-000000000001",
  "doctorId": "00000000-0000-0000-0000-000000000002",
  "scheduledAt": "1970-01-01T00:00:00.000Z"
}
```

## Best Practices

### 1. Property Design

- **Focus on invariants**: Test properties that should always hold
- **Use universal quantifiers**: Properties should work for "any" valid input
- **Avoid implementation details**: Test behavior, not implementation
- **Make properties independent**: Each property should test one concern

### 2. Generator Design

- **Generate realistic data**: Use domain-appropriate generators
- **Include edge cases**: Ensure generators can produce boundary values
- **Maintain relationships**: Respect foreign key constraints and business rules
- **Use smart generators**: Create generators that produce valid business scenarios

### 3. Test Organization

- **Group by feature**: Organize property tests by business feature
- **Clear naming**: Use descriptive names that explain what property is being tested
- **Document properties**: Include comments explaining the property being tested
- **Reference requirements**: Link each property to specific requirements

### 4. Performance Considerations

- **Reasonable iteration counts**: Balance thoroughness with execution time
- **Efficient generators**: Avoid expensive operations in generators
- **Parallel execution**: Run property tests in parallel when possible
- **Resource cleanup**: Ensure tests clean up resources properly

## Integration with Existing Tests

Property-based tests complement traditional unit tests:

```typescript
describe('BookingService', () => {
  // Traditional unit tests for specific scenarios
  describe('unit tests', () => {
    it('should create booking with valid data', async () => {
      // Specific test case
    });
    
    it('should reject booking for unavailable slot', async () => {
      // Specific test case
    });
  });
  
  // Property-based tests for general behavior
  describe('property tests', () => {
    it('should maintain booking invariants', async () => {
      // Property test
    });
    
    it('should handle concurrent bookings correctly', async () => {
      // Property test
    });
  });
});
```

## Conclusion

Property-Based Testing provides a powerful complement to traditional testing approaches in the Amrutam Telemedicine Platform. By defining and testing universal properties, we can:

- Catch edge cases that manual testing might miss
- Provide executable specifications for system behavior
- Ensure correctness across a wide range of inputs
- Build confidence in system reliability and robustness

The comprehensive property test suite helps ensure that the platform meets its correctness requirements and maintains high quality as it evolves.