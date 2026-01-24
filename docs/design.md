# Amrutam Telemedicine Platform Backend - Design Document

## Overview

The Amrutam Telemedicine Platform Backend is a distributed, microservices-based healthcare system designed for production-grade performance, security, and compliance. The architecture emphasizes strong consistency for critical operations (booking, payments), eventual consistency for non-critical workflows, and comprehensive observability throughout.

The system is built around event-driven architecture with synchronous APIs for user-facing operations and asynchronous processing for side effects. This design ensures low latency for critical paths while maintaining data integrity and system resilience.

## Architecture

### High-Level Architecture

The system follows a layered microservices architecture:

```
┌─────────────────┐    ┌─────────────────┐
│   Web Client    │    │  Mobile Client  │
└─────────┬───────┘    └─────────┬───────┘
          │                      │
          └──────────┬───────────┘
                     │
          ┌─────────────────┐
          │   API Gateway   │
          └─────────┬───────┘
                    │
    ┌───────────────┼───────────────┐
    │               │               │
┌───▼───┐    ┌─────▼─────┐    ┌───▼────┐
│ Auth  │    │  Booking  │    │ User   │
│Service│    │  Service  │    │Service │
└───┬───┘    └─────┬─────┘    └───┬────┘
    │              │              │
    └──────────────┼──────────────┘
                   │
          ┌────────▼────────┐
          │   Event Bus     │
          └────────┬────────┘
                   │
    ┌──────────────┼──────────────┐
    │              │              │
┌───▼───┐    ┌─────▼─────┐    ┌───▼────┐
│ Audit │    │   Email   │    │Analytics│
│Worker │    │  Worker   │    │ Worker │
└───────┘    └───────────┘    └────────┘
```

### Service Boundaries

**API Gateway**: Single entry point handling authentication, rate limiting, request validation, and routing
**Auth Service**: OAuth2/JWT authentication, MFA, RBAC, session management
**User Service**: User profiles, doctor profiles, specializations, verification
**Booking Service**: Availability management, consultation booking, slot locking
**Consultation Service**: Consultation lifecycle, prescriptions, medical records
**Audit Service**: Compliance logging, immutable audit trails
**Notification Service**: Email, SMS, push notifications
**Analytics Service**: Metrics aggregation, reporting, dashboards

## Components and Interfaces

### Core Services

#### API Gateway
- **Responsibilities**: Request routing, authentication, rate limiting, request/response transformation
- **Technology**: Kong or AWS API Gateway
- **Interfaces**: 
  - REST endpoints for all client requests
  - Service discovery integration
  - JWT token validation
  - Rate limiting per user/IP

#### Auth Service
- **Responsibilities**: User authentication, authorization, token management
- **Technology**: Node.js/Express with Passport.js
- **Interfaces**:
  - `POST /auth/login` - User authentication
  - `POST /auth/refresh` - Token refresh
  - `POST /auth/mfa/verify` - MFA verification
  - `GET /auth/validate` - Token validation for other services

#### Booking Service
- **Responsibilities**: Doctor availability, consultation booking, slot management
- **Technology**: Node.js/Express with PostgreSQL
- **Interfaces**:
  - `GET /doctors/{id}/availability` - Fetch available slots
  - `POST /bookings` - Create consultation booking
  - `PUT /bookings/{id}` - Update booking status
  - `DELETE /bookings/{id}` - Cancel booking

#### User Service
- **Responsibilities**: User profiles, doctor verification, specializations
- **Technology**: Node.js/Express with PostgreSQL
- **Interfaces**:
  - `POST /users` - User registration
  - `GET /users/{id}` - User profile
  - `PUT /users/{id}` - Update profile
  - `GET /doctors` - Search doctors

### Data Flow Patterns

#### Synchronous Operations (Strong Consistency)
- User authentication
- Booking creation/cancellation
- Payment processing
- Real-time availability queries

#### Asynchronous Operations (Eventual Consistency)
- Audit logging
- Email notifications
- Analytics data processing
- Cache invalidation

## Data Models

### Core Entities

#### User Entity
```typescript
interface User {
  id: string;           // UUID
  email: string;        // Unique identifier
  role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
  mfaEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Doctor Entity
```typescript
interface Doctor {
  userId: string;       // FK to User
  specialization: string;
  licenseId: string;    // Medical license
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  consultationFee: number;
  experience: number;   // Years of experience
}
```

#### AvailabilitySlot Entity
```typescript
interface AvailabilitySlot {
  id: string;           // UUID
  doctorId: string;     // FK to Doctor
  startTime: Date;
  endTime: Date;
  status: 'AVAILABLE' | 'BOOKED' | 'BLOCKED';
  version: number;      // For optimistic locking
  createdAt: Date;
}
```

#### Consultation Entity
```typescript
interface Consultation {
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
```

#### Prescription Entity
```typescript
interface Prescription {
  id: string;           // UUID
  consultationId: string; // FK to Consultation
  medication: string;
  dosage: string;
  duration: string;
  instructions: string;
  createdAt: Date;
}
```

#### AuditLog Entity
```typescript
interface AuditLog {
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
```

### Database Schema Design

#### Partitioning Strategy
- **Consultations**: Partitioned by date (monthly partitions)
- **AuditLogs**: Partitioned by date (monthly partitions)
- **AvailabilitySlots**: Indexed by doctorId and startTime

#### Indexing Strategy
- **Users**: Index on email, role
- **Doctors**: Index on specialization, verificationStatus
- **AvailabilitySlots**: Composite index on (doctorId, startTime, status)
- **Consultations**: Index on patientId, doctorId, scheduledAt
- **AuditLogs**: Index on actorId, createdAt, resource

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property Reflection

After reviewing all properties identified in the prework, several can be consolidated to eliminate redundancy:

**Consolidations:**
- Properties 1.2, 1.4, 1.5 can be combined into a comprehensive authentication and authorization property
- Properties 2.2, 2.3 can be combined into a booking concurrency control property  
- Properties 4.1, 4.2 can be combined into a comprehensive audit logging property
- Properties 6.1, 6.2, 6.3 can be combined into a comprehensive observability property
- Properties 8.1, 8.2, 8.3 can be combined into a comprehensive security property

**Unique Properties Retained:**
- User registration with encryption (1.1)
- Booking performance and consistency (2.1, combined 2.2/2.3)
- Event publication (2.4)
- Error handling (2.5)
- Availability management (3.1, 3.2, 3.3, 3.5)
- Combined audit logging (4.1/4.2)
- Audit performance and encryption (4.3, 4.4, 4.5)
- Medical workflow properties (5.1, 5.2, 5.3, 5.4, 5.5)
- Combined observability (6.1/6.2/6.3)
- Performance SLA (6.5)
- Resilience patterns (7.1, 7.2, 7.3, 7.4, 7.5)
- Combined security (8.1/8.2/8.3)
- Security logging and OWASP (8.4, 8.5)
- Backup and recovery (9.1, 9.2, 9.3)
- API validation and idempotency (10.1, 10.2)
- API responses and rate limiting (10.3, 10.4, 10.5)

### Correctness Properties

**Property 1: User registration with encryption**
*For any* valid user registration data, creating a user account should result in encrypted storage of sensitive information and successful account creation
**Validates: Requirements 1.1**

**Property 2: Authentication and authorization**
*For any* user credentials and resource access attempt, the system should validate credentials using OAuth2/JWT, enforce MFA for doctors, log failed attempts with rate limiting, and grant access only when permissions are appropriate
**Validates: Requirements 1.2, 1.4, 1.5**

**Property 3: Doctor authentication MFA enforcement**
*For any* doctor login attempt, the authentication process should require and validate multi-factor authentication before granting access
**Validates: Requirements 1.3**

**Property 4: Booking performance**
*For any* doctor availability query, the system should return available slots within 200ms response time
**Validates: Requirements 2.1**

**Property 5: Booking concurrency control**
*For any* booking request with idempotency key, the system should prevent duplicate bookings through database transactions and ensure only one booking succeeds when multiple patients attempt to book the same slot simultaneously
**Validates: Requirements 2.2, 2.3**

**Property 6: Booking event publication**
*For any* confirmed booking, the system should publish a CONSULTATION_BOOKED event to the Event_Bus
**Validates: Requirements 2.4**

**Property 7: Booking error handling**
*For any* failed booking request, the system should maintain slot availability unchanged and return appropriate error messages
**Validates: Requirements 2.5**

**Property 8: Availability slot creation**
*For any* doctor availability slot creation, the system should store the slot with start time, end time, and status fields
**Validates: Requirements 3.1**

**Property 9: Cache invalidation on schedule updates**
*For any* doctor schedule update, the system should immediately invalidate cached availability data
**Validates: Requirements 3.2**

**Property 10: Atomic slot status updates**
*For any* availability slot booking, the system should update the slot status to BOOKED atomically
**Validates: Requirements 3.3**

**Property 11: Optimistic locking for availability updates**
*For any* concurrent doctor availability updates, the system should prevent conflicting modifications through optimistic locking with version control
**Validates: Requirements 3.5**

**Property 12: Comprehensive audit logging**
*For any* user action, the system should create an immutable audit log entry containing actor ID, action type, resource, and timestamp
**Validates: Requirements 4.1, 4.2**

**Property 13: Audit query performance**
*For any* audit data query, the system should return results within compliance timeframes
**Validates: Requirements 4.3**

**Property 14: Audit log encryption and partitioning**
*For any* audit log storage, the system should encrypt logs using AES-256 and partition them by month for performance
**Validates: Requirements 4.4, 4.5**

**Property 15: Consultation record creation**
*For any* scheduled consultation, the system should create a consultation record with patient and doctor information
**Validates: Requirements 5.1**

**Property 16: Prescription association**
*For any* doctor-created prescription, the system should associate it with the consultation and store medication details
**Validates: Requirements 5.2**

**Property 17: Consultation completion workflow**
*For any* completed consultation, the system should update the status and trigger billing processes
**Validates: Requirements 5.3**

**Property 18: Prescription access control**
*For any* prescription data access attempt, the system should enforce role-based authorization
**Validates: Requirements 5.4**

**Property 19: PHI encryption at rest**
*For any* medical data handling, the system should encrypt all PHI (Protected Health Information) at rest
**Validates: Requirements 5.5**

**Property 20: Comprehensive observability**
*For any* API request or system event, the system should emit metrics for success rate/latency/error rate, generate structured JSON logs with correlation IDs, and provide OpenTelemetry-based tracing for distributed operations
**Validates: Requirements 6.1, 6.2, 6.3**

**Property 21: Performance alerting**
*For any* performance threshold breach, the system should trigger appropriate alerts
**Validates: Requirements 6.4**

**Property 22: Performance SLA compliance**
*For any* request processing, the system should maintain p95 latency under 200ms for reads and 500ms for writes
**Validates: Requirements 6.5**

**Property 23: Circuit breaker implementation**
*For any* service-to-service communication, the system should implement circuit breakers to prevent cascading failures
**Validates: Requirements 7.1**

**Property 24: Retry with exponential backoff**
*For any* failed idempotent operation, the system should retry with exponential backoff
**Validates: Requirements 7.2**

**Property 25: Event bus delivery guarantees**
*For any* Event_Bus message delivery, the system should ensure at-least-once delivery with dead letter queues for failed messages
**Validates: Requirements 7.3**

**Property 26: Database connection resilience**
*For any* database connection failure, the system should implement connection pooling and failover
**Validates: Requirements 7.4**

**Property 27: Saga pattern for distributed transactions**
*For any* distributed transaction, the system should use saga patterns for eventual consistency
**Validates: Requirements 7.5**

**Property 28: Comprehensive security controls**
*For any* data transmission or storage, the system should use TLS encryption for communications, encrypt sensitive data at rest using AES-256, and enforce role-based access control for resource access
**Validates: Requirements 8.1, 8.2, 8.3**

**Property 29: Security event logging**
*For any* security event, the system should log it for threat detection
**Validates: Requirements 8.4**

**Property 30: OWASP security mitigations**
*For any* potential attack vector, the system should implement OWASP Top 10 mitigations including IDOR prevention
**Validates: Requirements 8.5**

**Property 31: Automated backup scheduling**
*For any* data write operation, the system should perform daily automated backups
**Validates: Requirements 9.1**

**Property 32: Disaster recovery capabilities**
*For any* disaster scenario, the system should support recovery with RPO <15 minutes and RTO <1 hour
**Validates: Requirements 9.2**

**Property 33: WAL streaming for recovery**
*For any* database operation, the system should use WAL streaming for near-real-time recovery
**Validates: Requirements 9.3**

**Property 34: API schema validation and idempotency**
*For any* API request, the system should validate against OpenAPI 3.0 schemas and support idempotency keys for write operations
**Validates: Requirements 10.1, 10.2**

**Property 35: API response standards and rate limiting**
*For any* API response, the system should include appropriate HTTP status codes and error details, return 429 status codes with retry-after headers when rate limits are exceeded, and maintain API versioning for backward compatibility
**Validates: Requirements 10.3, 10.4, 10.5**

## Error Handling

### Error Categories

**Validation Errors**: Input validation failures, schema violations
- HTTP 400 Bad Request with detailed field-level errors
- Structured error response with error codes and messages

**Authentication/Authorization Errors**: Invalid credentials, insufficient permissions
- HTTP 401 Unauthorized for authentication failures
- HTTP 403 Forbidden for authorization failures
- Rate limiting with HTTP 429 Too Many Requests

**Business Logic Errors**: Booking conflicts, invalid state transitions
- HTTP 409 Conflict for booking conflicts
- HTTP 422 Unprocessable Entity for business rule violations

**System Errors**: Database failures, external service unavailability
- HTTP 500 Internal Server Error with correlation ID
- Circuit breaker activation for downstream failures
- Graceful degradation where possible

### Error Response Format

```json
{
  "error": {
    "code": "BOOKING_CONFLICT",
    "message": "The selected time slot is no longer available",
    "correlationId": "req-123e4567-e89b-12d3-a456-426614174000",
    "details": {
      "slotId": "slot-789",
      "conflictReason": "ALREADY_BOOKED"
    }
  }
}
```

### Retry and Circuit Breaker Policies

**Retry Policy**:
- Exponential backoff: 100ms, 200ms, 400ms, 800ms, 1600ms
- Maximum 5 retries for idempotent operations
- Jitter applied to prevent thundering herd

**Circuit Breaker**:
- Failure threshold: 5 consecutive failures
- Timeout: 30 seconds
- Half-open state: Single test request
- Success threshold to close: 3 consecutive successes

## Testing Strategy

### Dual Testing Approach

The system will implement both unit testing and property-based testing to ensure comprehensive coverage:

**Unit Testing**:
- Specific examples demonstrating correct behavior
- Edge cases and error conditions
- Integration points between components
- Mock external dependencies for isolated testing

**Property-Based Testing**:
- Universal properties that should hold across all inputs
- Minimum 100 iterations per property test
- Each property test tagged with format: **Feature: amrutam-telemedicine-backend, Property {number}: {property_text}**
- Uses Hypothesis (Python) or fast-check (JavaScript/TypeScript) for property generation

### Property-Based Testing Library

**Technology**: fast-check for Node.js/TypeScript services
**Configuration**: Minimum 100 iterations per property test
**Tagging**: Each property test must reference the corresponding design document property

### Testing Coverage Requirements

**Unit Tests**:
- API endpoint validation
- Database transaction handling
- Authentication and authorization flows
- Error handling scenarios

**Property-Based Tests**:
- Data consistency across operations
- Idempotency guarantees
- Concurrency control mechanisms
- Security property enforcement

**Integration Tests**:
- End-to-end booking workflows
- Event bus message processing
- Database backup and recovery
- API gateway routing and authentication

### Test Data Management

**Test Database**: Separate PostgreSQL instance for testing
**Data Fixtures**: Predefined test data for consistent scenarios
**Data Generators**: Property-based test generators for random valid inputs
**Cleanup**: Automatic test data cleanup after each test suite

## Performance and Scalability

### Caching Strategy

**Redis Cache Layers**:
- Doctor availability: TTL 5 minutes
- User profiles: TTL 30 minutes
- Authentication tokens: TTL matches JWT expiration
- API rate limiting counters: TTL 1 hour

**Cache Invalidation**:
- Write-through invalidation for critical data
- Event-driven cache invalidation via Event Bus
- Cache warming for frequently accessed data

### Database Optimization

**Connection Pooling**:
- Maximum 20 connections per service instance
- Connection timeout: 30 seconds
- Idle connection timeout: 10 minutes

**Query Optimization**:
- Prepared statements for all queries
- Query execution plan monitoring
- Slow query logging and analysis

**Partitioning Strategy**:
- Consultations partitioned by month
- Audit logs partitioned by month
- Automatic partition creation and cleanup

### Horizontal Scaling

**Stateless Services**: All services designed to be stateless for horizontal scaling
**Load Balancing**: Round-robin with health checks
**Auto-scaling**: CPU and memory-based scaling triggers
**Database Read Replicas**: Read-only replicas for query distribution

## Security Architecture

### Authentication and Authorization

**OAuth2 Flow**:
- Authorization Code flow for web applications
- PKCE for mobile applications
- Client credentials for service-to-service communication

**JWT Token Structure**:
- Access tokens: 15-minute expiration
- Refresh tokens: 7-day expiration
- Token rotation on refresh

**Multi-Factor Authentication**:
- TOTP (Time-based One-Time Password) for doctors
- SMS backup for MFA recovery
- MFA bypass codes for emergency access

### Data Protection

**Encryption at Rest**:
- AES-256 encryption for sensitive data
- Separate encryption keys per data type
- Key rotation every 90 days

**Encryption in Transit**:
- TLS 1.3 for all communications
- Certificate pinning for mobile applications
- HSTS headers for web applications

**Data Masking**:
- PII masking in logs and monitoring
- PHI redaction in non-production environments
- Tokenization for payment data

### Security Monitoring

**Threat Detection**:
- Failed authentication attempt monitoring
- Unusual access pattern detection
- SQL injection attempt logging

**Compliance Logging**:
- HIPAA-compliant audit trails
- Immutable log storage
- Log integrity verification

## Deployment and Operations

### Infrastructure as Code

**Technology**: Terraform for infrastructure provisioning
**Environments**: Development, Staging, Production
**Configuration Management**: Environment-specific variable files
**State Management**: Remote state storage with locking

### Container Orchestration

**Technology**: Kubernetes for container orchestration
**Service Mesh**: Istio for service-to-service communication
**Ingress**: NGINX Ingress Controller with TLS termination
**Secrets Management**: Kubernetes Secrets with external secret management

### Monitoring and Alerting

**Metrics Collection**: Prometheus for metrics collection
**Visualization**: Grafana dashboards for monitoring
**Log Aggregation**: ELK stack for centralized logging
**Alerting**: AlertManager for alert routing and notification

### Backup and Recovery

**Database Backups**:
- Daily full backups
- Continuous WAL archiving
- Point-in-time recovery capability
- Cross-region backup replication

**Application Data**:
- File system snapshots
- Configuration backup
- Secrets backup and rotation

**Recovery Testing**:
- Monthly recovery drills
- Automated recovery testing
- Recovery time objective (RTO): 1 hour
- Recovery point objective (RPO): 15 minutes