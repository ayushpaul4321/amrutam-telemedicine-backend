# Amrutam Telemedicine Platform Backend

A production-grade, HIPAA-compliant telemedicine platform backend built with modern microservices architecture, supporting 100k+ daily consultations with enterprise-level security, monitoring, and scalability.

## 🏥 Overview

The Amrutam Telemedicine Platform is a comprehensive healthcare system designed to support critical workflows including user management, doctor availability, consultation booking, prescriptions, compliance auditing, and administrative analytics. The platform maintains 99.95% availability with healthcare-grade security and auditability.

### Key Features

- **🔐 Enterprise Security**: HIPAA-compliant with end-to-end encryption, OWASP Top 10 protection
- **⚡ High Performance**: p95 latency <200ms for reads, <500ms for writes
- **🚀 Scalable Architecture**: Supports 100k+ daily consultations with auto-scaling
- **📊 Comprehensive Monitoring**: Real-time observability with Prometheus, Grafana, and OpenTelemetry
- **🔄 Event-Driven**: Asynchronous processing with Redis Streams and saga patterns
- **🛡️ Resilient**: Circuit breakers, retry logic, and disaster recovery capabilities
- **📋 Compliant**: Complete audit trails and immutable logging for healthcare compliance

## 🏗️ Architecture

The platform follows a distributed microservices architecture with event-driven communication:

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

## 🛠️ Technology Stack

### Core Technologies
- **Runtime**: Node.js 18+ with TypeScript
- **Database**: PostgreSQL 15+ with connection pooling and read replicas
- **Cache**: Redis 7+ with clustering and encryption
- **Message Queue**: Redis Streams for event processing
- **API Gateway**: Express.js with comprehensive middleware

### Infrastructure & DevOps
- **Containerization**: Docker with multi-stage builds
- **Orchestration**: Kubernetes with Helm charts and Istio service mesh
- **Infrastructure as Code**: Terraform with AWS provider
- **CI/CD**: GitHub Actions with automated testing and deployment
- **Monitoring**: Prometheus, Grafana, OpenTelemetry, and CloudWatch

### Security & Compliance
- **Authentication**: OAuth2/JWT with multi-factor authentication
- **Encryption**: TLS 1.3, AES-256 for data at rest
- **Secrets Management**: AWS Secrets Manager with rotation
- **Compliance**: HIPAA-compliant audit trails and data handling

## 🏢 Services Architecture

### 🚪 Gateway Service (Port 3000)
**Central API gateway with comprehensive security and routing**
- Request routing and load balancing
- JWT authentication and authorization
- Rate limiting (per-user and per-IP)
- Request/response validation against OpenAPI schemas
- CORS, security headers, and OWASP protection
- Distributed tracing and metrics collection

### 🔐 Auth Service (Port 3001)
**Enterprise authentication and authorization**
- OAuth2/JWT token management with refresh tokens
- Multi-factor authentication for doctors
- Role-based access control (RBAC)
- Session management with Redis
- Password policies and account lockout
- Security event logging

### 👥 User Service (Port 3002)
**User and doctor profile management**
- User registration and profile management
- Doctor verification and license management
- Specialization and availability management
- User search and filtering with caching
- Profile photo and document storage
- Integration with external verification services

### 📅 Booking Service (Port 3003)
**Consultation booking with concurrency control**
- Doctor availability slot management
- Consultation booking with SELECT FOR UPDATE locking
- Idempotency key handling for safe retries
- Event publishing for booking confirmations
- Calendar integration and conflict resolution
- Automated reminder notifications

### 🏥 Consultation Service (Port 3004)
**Consultation lifecycle and prescription management**
- Consultation status management and workflows
- Prescription creation with drug interaction checking
- Medical record handling with PHI encryption
- Billing event triggers and integration
- Telemedicine session management
- Clinical decision support tools

### 📋 Audit Service (Port 3005)
**HIPAA-compliant audit logging and compliance**
- Immutable audit log storage with encryption
- Comprehensive action logging for all operations
- Monthly partitioning for performance optimization
- Compliance reporting and data retention
- Security event correlation and alerting
- Automated compliance checks

### 📧 Notification Service (Port 3006)
**Multi-channel notification delivery**
- Email notifications with template management
- SMS integration with delivery tracking
- Push notifications for mobile apps
- Event-driven notification processing
- Delivery status tracking and retry logic
- Notification preferences management

## ✅ Features Implemented

### **Task 1: Project Structure and Development Environment**
- ✅ Monorepo structure with workspace management
- ✅ TypeScript configuration with strict mode
- ✅ ESLint, Prettier, and pre-commit hooks
- ✅ Docker containers for local development
- ✅ Package.json files for each service

### **Task 2: Core Data Models and Database Schema**
- ✅ **TypeScript Interfaces**: Complete type definitions for all entities
- ✅ **PostgreSQL Database**: Optimized schema with indexing and partitioning
- ✅ **Migration System**: Robust forward/rollback migrations
- ✅ **Data Validation**: Comprehensive Joi-based validation
- ✅ **Connection Pooling**: Production-ready database connections

### **Task 3: Authentication and Authorization Service**
- ✅ **OAuth2/JWT Implementation**: Secure token-based authentication
- ✅ **User Registration/Login**: Complete auth workflows
- ✅ **Multi-Factor Authentication**: TOTP-based MFA for doctors
- ✅ **Role-Based Access Control**: Middleware for authorization
- ✅ **Token Management**: JWT validation and refresh logic

### **Task 4: User Management Service**
- ✅ **Profile Management**: User and doctor profile CRUD operations
- ✅ **Doctor Verification**: License verification and approval workflow
- ✅ **Specialization Management**: Medical specialties and credentials
- ✅ **Search and Filtering**: Advanced user search capabilities

### **Task 5: Booking Service Core Functionality**
- ✅ **Availability Management**: Doctor slot creation and management
- ✅ **Consultation Booking**: Transactional booking with concurrency control
- ✅ **SELECT FOR UPDATE Locking**: Prevents double booking
- ✅ **Idempotency Keys**: Safe retry mechanisms
- ✅ **Optimistic Locking**: Version-controlled slot updates

### **Task 6: Event Bus and Asynchronous Processing**
- ✅ **Redis Streams Event Bus**: Reliable message delivery
- ✅ **Event Publishing**: Booking confirmations and status updates
- ✅ **Event Consumers**: Notification and audit logging consumers
- ✅ **Dead Letter Queue**: Failed message handling and reprocessing
- ✅ **Event Correlation**: Distributed tracing with correlation IDs
- ✅ **Monitoring**: Health checks, metrics, and alerting

### **Task 7: Consultation and Prescription Management**
- ✅ **Consultation Service**: Complete lifecycle management
- ✅ **Prescription Creation**: Drug interaction checking and validation
- ✅ **PHI Encryption**: HIPAA-compliant medical data encryption
- ✅ **Billing Integration**: Event-driven billing triggers
- ✅ **Medical Records**: Secure storage and retrieval

### **Task 8: Audit Logging and Compliance**
- ✅ **Immutable Audit Logs**: Tamper-proof compliance logging
- ✅ **Comprehensive Tracking**: All user actions logged
- ✅ **AES-256 Encryption**: Encrypted audit log storage
- ✅ **Monthly Partitioning**: Performance-optimized storage
- ✅ **Compliance Reporting**: Automated compliance checks

### **Task 9: Caching Layer with Redis**
- ✅ **Redis Caching**: Doctor availability and user profile caching
- ✅ **Cache-Aside Pattern**: TTL management and invalidation
- ✅ **Cache Warming**: Preloaded frequently accessed data
- ✅ **Performance Monitoring**: Cache hit rates and metrics

### **Task 10: API Gateway and Routing**
- ✅ **Centralized Gateway**: Single entry point with routing
- ✅ **JWT Authentication**: Token validation middleware
- ✅ **Rate Limiting**: Per-user and per-IP protection
- ✅ **Request Validation**: OpenAPI schema validation
- ✅ **Security Headers**: CORS and OWASP protection

### **Task 11: Observability and Monitoring**
- ✅ **Prometheus Metrics**: Comprehensive metrics collection
- ✅ **Structured Logging**: JSON logs with correlation IDs
- ✅ **OpenTelemetry Tracing**: Distributed request tracing
- ✅ **Grafana Dashboards**: Real-time system monitoring
- ✅ **Alerting**: Performance threshold alerts

### **Task 12: Resilience Patterns**
- ✅ **Circuit Breakers**: Service-to-service protection
- ✅ **Retry Logic**: Exponential backoff with jitter
- ✅ **Connection Pooling**: Database failover support
- ✅ **Saga Patterns**: Distributed transaction management
- ✅ **Health Checks**: Graceful shutdown and startup

### **Task 13: Security Controls**
- ✅ **TLS Encryption**: All service communications encrypted
- ✅ **AES-256 Encryption**: Sensitive data at rest protection
- ✅ **RBAC Implementation**: Role-based access control
- ✅ **Security Event Logging**: Threat detection and monitoring
- ✅ **OWASP Mitigations**: Top 10 security vulnerabilities addressed

### **Task 14: Backup and Disaster Recovery**
- ✅ **Automated Backups**: Daily PostgreSQL backups
- ✅ **WAL Streaming**: Near-real-time recovery capability
- ✅ **Cross-Region Replication**: Disaster recovery procedures
- ✅ **RPO/RTO Compliance**: <15min RPO, <1hr RTO targets
- ✅ **Backup Testing**: Automated restoration validation

### **Task 15: Checkpoint - All Tests Passing**
- ✅ **Test Suite**: Comprehensive unit and integration tests
- ✅ **Property-Based Testing**: Fast-check implementation
- ✅ **Security Testing**: Vulnerability and penetration testing
- ✅ **Performance Testing**: Load and stress testing
- ✅ **Compliance Testing**: HIPAA and regulatory validation

### **Task 16: Docker Containerization and Orchestration** 🆕
- ✅ **Multi-Stage Dockerfiles**: Optimized container builds for all services
- ✅ **Docker Compose**: Development and production configurations
- ✅ **Kubernetes Manifests**: Production-ready K8s deployments
- ✅ **Health Checks**: Container health monitoring and readiness probes
- ✅ **Istio Service Mesh**: mTLS, traffic management, and observability
- ✅ **Security Hardening**: Non-root users and restricted contexts
- ✅ **Auto-Scaling**: HPA and PDB for high availability
- ✅ **Network Policies**: Security isolation and RBAC

### **Task 17: Infrastructure as Code** 🆕
- ✅ **Terraform Modules**: Complete AWS infrastructure provisioning
- ✅ **EKS Cluster**: Managed Kubernetes with auto-scaling
- ✅ **VPC Configuration**: Multi-AZ networking with security groups
- ✅ **RDS PostgreSQL**: Multi-AZ database with automated backups
- ✅ **ElastiCache Redis**: Clustered caching with encryption
- ✅ **Monitoring Stack**: CloudWatch, Prometheus, and Grafana
- ✅ **CI/CD Pipeline**: GitHub Actions with automated deployment

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- Docker & Docker Compose
- Kubernetes cluster (for production)
- Terraform (for infrastructure)

### Local Development

1. **Clone and install dependencies**:
   ```bash
   git clone <your-repo-url>
   cd amrutam-telemedicine-backend
   npm install
   ```

2. **Set up environment variables**:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Start infrastructure with Docker**:
   ```bash
   make dev  # or npm run docker:up
   ```

4. **Run database migrations**:
   ```bash
   npm run migrate up
   ```

5. **Build all services**:
   ```bash
   npm run build
   ```

6. **Start all services**:
   ```bash
   npm run dev
   ```

### Docker Deployment

#### Development Environment
```bash
# Start development environment with hot reload
make dev

# View logs
make logs

# Stop services
make stop
```

#### Production Environment
```bash
# Build and start production environment
make prod

# Build Docker images
make build

# Push to registry
make push
```

### Kubernetes Deployment

#### Prerequisites
- Kubernetes cluster (EKS, GKE, or AKS)
- kubectl configured
- Istio service mesh (optional but recommended)

#### Quick Deployment
```bash
# Deploy to Kubernetes
make k8s-deploy

# Validate deployment
make k8s-validate

# Check status
make k8s-status
```

#### Manual Deployment
```bash
cd k8s

# Deploy infrastructure
kubectl apply -f namespace.yaml
kubectl apply -f configmap.yaml
kubectl apply -f secrets.yaml

# Deploy databases
kubectl apply -f postgres.yaml
kubectl apply -f redis.yaml

# Deploy services
kubectl apply -f auth-service.yaml
kubectl apply -f user-service.yaml
kubectl apply -f booking-service.yaml
kubectl apply -f consultation-service.yaml
kubectl apply -f audit-service.yaml
kubectl apply -f notification-service.yaml
kubectl apply -f gateway.yaml

# Apply scaling and security
kubectl apply -f hpa.yaml
kubectl apply -f pdb.yaml
kubectl apply -f network-policies.yaml

# Deploy Istio configuration (if using Istio)
kubectl apply -f istio/
```

### Infrastructure Provisioning

#### AWS Infrastructure with Terraform
```bash
cd terraform

# Initialize Terraform
terraform init

# Plan deployment
terraform plan -var-file="environments/dev/terraform.tfvars"

# Apply infrastructure
terraform apply -var-file="environments/dev/terraform.tfvars"

# Or use the deployment script
./scripts/deploy.sh dev
```

### Service URLs
- **API Gateway**: http://localhost:3000 (Production entry point)
- **Auth Service**: http://localhost:3001
- **User Service**: http://localhost:3002
- **Booking Service**: http://localhost:3003
- **Consultation Service**: http://localhost:3004
- **Audit Service**: http://localhost:3005
- **Notification Service**: http://localhost:3006
- **Health Checks**: `GET /{service}/health`
- **API Documentation**: `GET /{service}/api/v1/docs`
- **Metrics**: `GET /{service}/metrics`

### Monitoring URLs
- **Grafana**: http://localhost:3000 (admin/admin)
- **Prometheus**: http://localhost:9090
- **Jaeger**: http://localhost:16686
- **AlertManager**: http://localhost:9093

## 🎯 Event-Driven Architecture

### Event Bus Features
- **Redis Streams**: Durable, scalable message queuing
- **Consumer Groups**: Load balancing and fault tolerance
- **Dead Letter Queue**: Failed message recovery
- **Event Correlation**: Full request tracing
- **Retry Logic**: Exponential backoff with circuit breakers

### Event Types
```typescript
// Booking Events
CONSULTATION_BOOKED       // New consultation scheduled
CONSULTATION_CANCELLED    // Consultation cancelled
CONSULTATION_STATUS_UPDATED // Status changes
AVAILABILITY_SLOT_BOOKED  // Doctor slot reserved
AVAILABILITY_SLOT_RELEASED // Doctor slot released

// User Events  
USER_CREATED             // New user registered
DOCTOR_VERIFIED          // Doctor verification completed

// Notification Events
BOOKING_CONFIRMATION_SENT // Email confirmation sent
PRESCRIPTION_READY       // Prescription available
```

### Event Message Structure
```typescript
interface EventMessage {
  id: string;                    // Unique event ID
  type: string;                  // Event type
  aggregateId: string;           // Resource ID
  aggregateType: string;         // Resource type
  data: any;                     // Event payload
  metadata: {
    correlationId: string;       // Request correlation
    traceId: string;            // Distributed tracing
    spanId: string;             // Current span
    userId?: string;            // User context
    timestamp: string;          // Event timestamp
    source: string;             // Source service
  };
}
```

## 🗄️ Database Schema

### Core Tables
1. **users**: User accounts with role-based access
2. **doctors**: Doctor profiles with verification status
3. **availability_slots**: Time slots with optimistic locking
4. **consultations**: Booking records with lifecycle management
5. **prescriptions**: Medical prescriptions
6. **audit_logs**: Immutable compliance audit trail
7. **booking_events**: Event sourcing for booking operations

### Key Features
- **UUID Primary Keys**: Enhanced security
- **Partitioning**: Monthly partitions for large tables
- **Indexing**: Optimized for query patterns
- **Constraints**: Data integrity at database level
- **Triggers**: Automatic timestamp management

## 🧪 Testing

### Test Types
- **Unit Tests**: Component isolation testing
- **Integration Tests**: Service interaction testing
- **Property-Based Tests**: Using fast-check for comprehensive coverage
- **Event Bus Tests**: Message flow and error handling

### Running Tests
```bash
npm test                    # All tests
npm run test:watch         # Watch mode
npm run test:coverage      # Coverage report
npm test -- --testPathPattern=booking  # Specific service
```

## 📊 Monitoring & Observability

### Health Checks
```bash
curl http://localhost:3002/health
```

### Event Bus Metrics
```bash
curl http://localhost:3002/metrics
```

### Key Metrics
- **Event Processing**: Published, consumed, failed events
- **Dead Letter Queue**: Failed message counts
- **Stream Health**: Pending messages, consumer lag
- **Performance**: Processing latency, throughput

## 🔧 Development

### Available Scripts
```bash
# Development
npm run dev                 # Start all services in dev mode
npm run build              # Build all services
npm run clean              # Clean build artifacts

# Docker Development
make dev                   # Start development environment
make prod                  # Start production environment
make build                 # Build all Docker images
make push                  # Push images to registry
make logs                  # View container logs
make stop                  # Stop all services

# Kubernetes
make k8s-deploy           # Deploy to Kubernetes
make k8s-validate         # Validate deployment
make k8s-status           # Check deployment status
make k8s-logs             # View pod logs
make k8s-clean            # Clean up resources

# Database
npm run migrate up         # Run migrations
npm run migrate down <id>  # Rollback migration
npm run migrate status     # Check migration status

# Testing
npm test                   # Run all tests
npm run test:watch        # Watch mode
npm run test:coverage     # Coverage report
make test                 # Run tests via Makefile

# Code Quality
npm run lint              # ESLint
npm run lint:fix          # Auto-fix linting issues
npm run format            # Prettier formatting
make lint                 # Lint via Makefile

# Infrastructure
cd terraform && terraform plan    # Plan infrastructure
cd terraform && terraform apply   # Deploy infrastructure
./terraform/scripts/deploy.sh dev # Deploy to dev environment

# Monitoring
make monitor-dev          # Open monitoring dashboards
make security-scan        # Run security scans
make backup               # Create database backup
```

### Event Bus Demo
```bash
# Run the comprehensive event bus demonstration
ts-node scripts/event-bus-demo.ts
```

## 📁 Project Structure

```
├── services/
│   ├── auth/              # Authentication service
│   ├── user/              # User management service
│   ├── booking/           # Booking & availability service
│   ├── consultation/      # Consultation & prescription service
│   ├── audit/             # Audit logging service
│   ├── notification/      # Notification service
│   └── gateway/           # API Gateway service
├── shared/
│   ├── types/             # TypeScript definitions
│   └── utils/             # Common utilities & event bus
├── k8s/                   # Kubernetes manifests
│   ├── istio/             # Istio service mesh configuration
│   ├── *.yaml             # Service deployments and configs
│   ├── deploy.sh          # Automated deployment script
│   └── validate-deployment.sh # Deployment validation
├── terraform/             # Infrastructure as Code
│   ├── modules/           # Reusable Terraform modules
│   ├── environments/      # Environment-specific configs
│   └── scripts/           # Deployment automation
├── docker/
│   ├── docker-compose.yml # Production stack
│   ├── docker-compose.override.yml # Development overrides
│   ├── docker-compose.prod.yml # Production overrides
│   └── postgres/          # Database initialization
├── monitoring/            # Monitoring configurations
│   ├── grafana/           # Grafana dashboards
│   ├── prometheus/        # Prometheus configs and alerts
│   └── alertmanager/      # Alert routing configuration
├── scripts/
│   ├── migrate.ts         # Database migration CLI
│   ├── event-bus-demo.ts  # Event bus demonstration
│   ├── backup-manager.ts  # Backup automation
│   └── setup-observability.ts # Monitoring setup
├── docs/
│   ├── event-bus-implementation.md
│   ├── security-implementation.md
│   ├── backup-disaster-recovery.md
│   └── observability-implementation.md
├── .github/
│   └── workflows/         # CI/CD pipelines
├── Makefile              # Development and deployment commands
└── .kiro/                # Kiro IDE specifications (not in git)
```

## 🔐 Security Features

- **JWT Authentication**: Secure token-based auth with refresh tokens
- **Multi-Factor Authentication**: TOTP for doctors with backup codes
- **Role-Based Access Control**: Fine-grained permissions and policies
- **Input Validation**: Comprehensive request validation with Joi/Zod
- **SQL Injection Prevention**: Parameterized queries and ORM protection
- **Rate Limiting**: API endpoint protection with Redis-based counters
- **CORS Configuration**: Cross-origin request security
- **Security Headers**: Helmet.js with OWASP recommendations
- **TLS Encryption**: End-to-end encryption for all communications
- **Container Security**: Non-root users and restricted security contexts
- **Network Policies**: Kubernetes network segmentation
- **Secrets Management**: Encrypted secrets with rotation policies
- **Vulnerability Scanning**: Automated container and dependency scanning
- **Audit Logging**: Complete action audit trail with tamper protection

## 🚀 Performance Features

- **Connection Pooling**: Optimized database connections with failover
- **Redis Caching**: Multi-layer caching with intelligent invalidation
- **Database Indexing**: Query optimization with composite indexes
- **Partitioning**: Large table performance with monthly partitions
- **Event-Driven Architecture**: Asynchronous processing with Redis Streams
- **Horizontal Scaling**: Stateless service design with auto-scaling
- **Load Balancing**: Consumer group distribution and health checks
- **Circuit Breakers**: Service protection with exponential backoff
- **Container Optimization**: Multi-stage builds and resource limits
- **CDN Integration**: Static asset delivery optimization
- **Query Optimization**: Database query performance monitoring
- **Compression**: Response compression and asset optimization

## 🏥 Healthcare Compliance

- **HIPAA Compliance**: PHI protection and audit trails
- **Data Encryption**: At-rest and in-transit encryption
- **Audit Logging**: Immutable compliance logs
- **Access Controls**: Role-based data access
- **Data Retention**: Configurable retention policies
- **Backup & Recovery**: Automated backup systems

## 🌐 API Documentation

Each service exposes OpenAPI documentation:
- **API Gateway**: http://localhost:3000/api/v1/docs
- **Auth Service**: http://localhost:3001/api/v1/docs
- **User Service**: http://localhost:3002/api/v1/docs
- **Booking Service**: http://localhost:3003/api/v1/docs
- **Consultation Service**: http://localhost:3004/api/v1/docs
- **Audit Service**: http://localhost:3005/api/v1/docs
- **Notification Service**: http://localhost:3006/api/v1/docs

### Example API Calls

```bash
# Health check through API Gateway
curl http://localhost:3000/health

# Create a booking through Gateway
curl -X POST http://localhost:3000/api/v1/bookings \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <jwt-token>" \
  -d '{
    "doctorId": "doctor-123",
    "patientId": "patient-456", 
    "slotId": "slot-789",
    "idempotencyKey": "booking-unique-key"
  }'

# Get doctor availability through Gateway
curl "http://localhost:3000/api/v1/availability/doctors/doctor-123/availability?startDate=2024-01-01&endDate=2024-01-31" \
  -H "Authorization: Bearer <jwt-token>"

# Direct service call (for development)
curl "http://localhost:3003/api/v1/availability/doctors/doctor-123/availability?startDate=2024-01-01&endDate=2024-01-31"
```

## 🔄 Event Bus Usage

### Publishing Events
```typescript
import { EventBusService } from '@amrutam/utils';

const eventBusService = new EventBusService(eventBus, 'booking-service');

await eventBusService.publishBookingEvent(
  'CONSULTATION_BOOKED',
  consultationId,
  {
    consultationId,
    patientId,
    doctorId,
    scheduledAt: new Date().toISOString()
  },
  {
    context: { userId: patientId },
    retryOnFailure: true,
    maxRetries: 3
  }
);
```

### Consuming Events
```typescript
import { EventBus } from '@amrutam/utils';

await eventBus.subscribe({
  consumerGroup: 'notification-service',
  consumerName: 'booking-consumer',
  streamName: 'booking',
  handler: async (event) => {
    // Process booking event
    await sendNotification(event.data);
  },
  onError: async (error, event) => {
    // Handle processing errors
    logger.error('Event processing failed', { error, event });
  }
});
```

## 📈 Scalability

### Horizontal Scaling
- **Stateless Services**: All services can be horizontally scaled
- **Load Balancing**: Built-in consumer group load balancing
- **Database Read Replicas**: Read scaling support
- **Redis Clustering**: Event bus scaling
- **Kubernetes HPA**: Automatic pod scaling based on CPU/memory
- **Container Orchestration**: Kubernetes with Istio service mesh
- **Multi-Region Deployment**: Cross-region replication support

### Performance Targets
- **Throughput**: 10,000+ events/second
- **Latency**: <200ms p95 for reads, <500ms for writes
- **Availability**: 99.95% uptime with health checks
- **Concurrency**: 1000+ concurrent users per service
- **Scaling**: Auto-scale from 3 to 50+ pods per service
- **Recovery**: <1 hour RTO, <15 minutes RPO

## 🛠️ Troubleshooting

### Common Issues

1. **Database Connection Errors**
   ```bash
   # Check PostgreSQL status
   make k8s-status  # For Kubernetes
   docker-compose -f docker/docker-compose.yml ps  # For Docker
   
   # View database logs
   kubectl logs -l app=postgres -n amrutam-telemedicine  # Kubernetes
   docker-compose -f docker/docker-compose.yml logs postgres  # Docker
   ```

2. **Redis Connection Issues**
   ```bash
   # Check Redis status
   kubectl get pods -l app=redis -n amrutam-telemedicine  # Kubernetes
   docker-compose -f docker/docker-compose.yml logs redis  # Docker
   
   # Test Redis connection
   kubectl exec -it redis-pod -n amrutam-telemedicine -- redis-cli ping
   redis-cli ping  # Local
   ```

3. **Service Discovery Issues**
   ```bash
   # Check Kubernetes services
   kubectl get services -n amrutam-telemedicine
   kubectl get endpoints -n amrutam-telemedicine
   
   # Check Istio configuration
   istioctl proxy-status
   istioctl proxy-config cluster gateway-pod -n amrutam-telemedicine
   ```

4. **Container Issues**
   ```bash
   # Check pod status
   kubectl get pods -n amrutam-telemedicine
   kubectl describe pod <pod-name> -n amrutam-telemedicine
   
   # View container logs
   kubectl logs <pod-name> -n amrutam-telemedicine -f
   ```

5. **Event Bus Issues**
   ```bash
   # Check event bus health
   curl http://localhost:3003/metrics
   
   # View dead letter queue
   redis-cli XRANGE events:dead-letter-queue - +
   
   # Check consumer groups
   redis-cli XINFO GROUPS booking
   ```

### Debug Mode
```bash
# Enable debug logging
LOG_LEVEL=debug npm run dev

# Kubernetes debug
kubectl set env deployment/auth-service LOG_LEVEL=debug -n amrutam-telemedicine
```

### Performance Debugging
```bash
# Check resource usage
kubectl top pods -n amrutam-telemedicine
kubectl top nodes

# View HPA status
kubectl get hpa -n amrutam-telemedicine

# Check network policies
kubectl get networkpolicies -n amrutam-telemedicine
```

## 🤝 Contributing

1. **Code Standards**: Follow TypeScript strict mode
2. **Testing**: Write tests for new features
3. **Commits**: Use conventional commit messages
4. **Documentation**: Update README for significant changes
5. **Code Review**: All changes require review

### Development Workflow
```bash
# Create feature branch
git checkout -b feature/new-feature

# Make changes and test
npm test
npm run lint

# Commit changes
git commit -m "feat: add new feature"

# Push and create PR
git push origin feature/new-feature
```

## 📄 License

Private - Amrutam Healthcare Platform

---

## 🎯 Next Steps

The platform now includes comprehensive Docker containerization, Kubernetes orchestration, and Infrastructure as Code. Current implementation status:

### ✅ **Completed Features**
1. **Complete Microservices Architecture** - All 7 services implemented
2. **Docker Containerization** - Production-ready containers with security
3. **Kubernetes Orchestration** - Full K8s deployment with Istio service mesh
4. **Infrastructure as Code** - Terraform modules for AWS deployment
5. **Comprehensive Security** - OWASP protection, mTLS, and compliance
6. **Observability Stack** - Prometheus, Grafana, and distributed tracing
7. **Backup & Disaster Recovery** - Automated backups with cross-region replication
8. **CI/CD Pipeline** - GitHub Actions with automated testing and deployment

### 🚧 **Future Enhancements**
1. **Advanced Analytics**: Business intelligence and reporting dashboards
2. **Multi-tenancy**: Support for multiple healthcare providers
3. **Mobile SDK**: React Native/Flutter client libraries
4. **AI Integration**: Clinical decision support and predictive analytics
5. **Internationalization**: Multi-language and multi-currency support
6. **Advanced Monitoring**: APM with distributed tracing and anomaly detection
7. **Edge Computing**: CDN integration and edge caching
8. **Blockchain Integration**: Immutable medical records and audit trails

### 📚 **Documentation**
- [Docker & Kubernetes Implementation](DOCKER_KUBERNETES_IMPLEMENTATION.md)
- [Infrastructure Implementation](INFRASTRUCTURE_IMPLEMENTATION_SUMMARY.md)
- [Security Implementation](SECURITY_IMPLEMENTATION_SUMMARY.md)
- [Event Bus Documentation](docs/event-bus-implementation.md)
- [Backup & Disaster Recovery](docs/backup-disaster-recovery.md)
- [Observability Implementation](docs/observability-implementation.md)

For detailed event bus documentation, see [docs/event-bus-implementation.md](docs/event-bus-implementation.md).