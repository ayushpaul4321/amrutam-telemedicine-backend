# Amrutam Telemedicine Platform Backend

A production-grade telemedicine platform backend built with Node.js, TypeScript, and PostgreSQL.

## Architecture

This is a microservices-based system with the following structure:

- **Shared Packages**: Common types and utilities
  - `@amrutam/types`: TypeScript interfaces and type definitions
  - `@amrutam/utils`: Database utilities, validation, and common functions

- **Services**: Individual microservices
  - `auth`: Authentication and authorization service
  - `booking`: Consultation booking and availability management
  - `user`: User and doctor profile management
  - `consultation`: Consultation lifecycle and prescription management

## Features Implemented

### ✅ Task 2: Core Data Models and Database Schema

- **TypeScript Interfaces**: Complete type definitions for all entities
  - User, Doctor, AvailabilitySlot, Consultation, Prescription, AuditLog
  - API response types and configuration interfaces
  
- **Database Schema**: PostgreSQL schema with proper indexing
  - 7 comprehensive migrations covering all tables
  - Optimized indexes for performance
  - Partitioning for consultations and audit logs
  - Automatic updated_at triggers

- **Database Migration System**: Robust migration framework
  - Forward and rollback migrations
  - Migration status tracking
  - Transaction-safe migrations
  - CLI tools for migration management

- **Data Validation**: Comprehensive validation using Joi
  - Schema validation for all entities
  - Input validation for API requests
  - Custom validation rules and error messages
  - Helper functions for easy validation

- **Database Connection Pooling**: Production-ready connection management
  - Singleton pattern for connection management
  - Configurable pool settings
  - Connection health monitoring
  - Transaction support with automatic rollback

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- Docker (optional, for local development)

### Installation

1. **Clone and install dependencies**:
   ```bash
   npm install
   ```

2. **Set up environment variables**:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Start databases with Docker**:
   ```bash
   npm run docker:up
   ```

4. **Run database migrations**:
   ```bash
   npm run migrate up
   ```

5. **Build the project**:
   ```bash
   npm run build
   ```

### Development

- **Start development environment**:
  ```bash
  npm run dev
  ```

- **Run tests**:
  ```bash
  npm test
  npm run test:watch
  npm run test:coverage
  ```

- **Database operations**:
  ```bash
  npm run migrate status    # Check migration status
  npm run migrate up        # Run pending migrations
  npm run migrate down <id> # Rollback specific migration
  ```

- **Docker operations**:
  ```bash
  npm run docker:up    # Start databases
  npm run docker:down  # Stop databases
  npm run docker:logs  # View logs
  ```

## Database Schema

### Core Tables

1. **users**: User accounts (patients, doctors, admins)
2. **doctors**: Doctor-specific information and verification
3. **availability_slots**: Doctor availability with optimistic locking
4. **consultations**: Consultation bookings and lifecycle
5. **prescriptions**: Medical prescriptions linked to consultations
6. **audit_logs**: Immutable audit trail for compliance
7. **migrations**: Migration tracking

### Key Features

- **UUID Primary Keys**: All tables use UUIDs for security
- **Optimistic Locking**: Version control for availability slots
- **Partitioning**: Monthly partitions for consultations and audit logs
- **Indexes**: Optimized for common query patterns
- **Constraints**: Data integrity enforced at database level
- **Triggers**: Automatic timestamp updates

## Validation

The system includes comprehensive validation for:

- **Entity Validation**: All database entities
- **API Input Validation**: Request payloads
- **Business Rules**: Domain-specific constraints
- **Security Validation**: Password strength, email format, etc.

### Example Usage

```typescript
import { ValidationHelper } from '@amrutam/utils';

// Validate user registration
const result = ValidationHelper.validateUserRegistration({
  email: 'user@example.com',
  password: 'SecurePass123!',
  role: 'PATIENT',
  firstName: 'John',
  lastName: 'Doe'
});

if (result.error) {
  console.error('Validation failed:', result.error);
} else {
  console.log('Valid data:', result.value);
}
```

## Database Connection

```typescript
import { DatabaseConnection, ConfigHelper } from '@amrutam/utils';

// Initialize database connection
const config = ConfigHelper.getDatabaseConfig();
const db = DatabaseConnection.getInstance(config);

// Execute query
const result = await db.query('SELECT * FROM users WHERE id = $1', [userId]);

// Execute transaction
await db.transaction(async (client) => {
  await client.query('INSERT INTO users ...');
  await client.query('INSERT INTO doctors ...');
});
```

## Migration System

```typescript
import { MigrationRunner, allMigrations } from '@amrutam/utils';

const db = DatabaseConnection.getInstance(config);
const migrationRunner = new MigrationRunner(db);

// Run all pending migrations
await migrationRunner.runMigrations(allMigrations);

// Check migration status
const executed = await migrationRunner.getExecutedMigrations();
console.log('Executed migrations:', executed);
```

## Testing

The project includes comprehensive tests:

- **Unit Tests**: Individual component testing
- **Integration Tests**: Database and service integration
- **Property-Based Tests**: Using fast-check for comprehensive testing
- **Validation Tests**: Input validation and error handling

Run tests with:
```bash
npm test                 # Run all tests
npm run test:watch      # Watch mode
npm run test:coverage   # With coverage report
```

## Project Structure

```
├── shared/
│   ├── types/          # TypeScript type definitions
│   └── utils/          # Database utilities and validation
├── services/
│   ├── auth/           # Authentication service
│   ├── booking/        # Booking service
│   ├── user/           # User management service
│   └── consultation/   # Consultation service
├── scripts/
│   └── migrate.ts      # Migration CLI tool
├── docker/
│   ├── docker-compose.yml
│   └── postgres/
└── docs/               # Documentation
```

## Environment Variables

Key environment variables (see `.env.example`):

- `DB_HOST`, `DB_PORT`, `DB_NAME`: Database connection
- `DB_USER`, `DB_PASSWORD`: Database credentials
- `JWT_SECRET`: JWT signing secret
- `REDIS_HOST`, `REDIS_PORT`: Redis connection
- `NODE_ENV`: Environment (development/production/test)

## Next Steps

This implementation provides the foundation for:

1. **Authentication Service**: JWT-based auth with MFA
2. **Booking Service**: Availability management and booking
3. **User Service**: Profile management and verification
4. **Consultation Service**: Medical consultations and prescriptions
5. **API Gateway**: Request routing and rate limiting
6. **Monitoring**: Observability and health checks

## Contributing

1. Follow TypeScript strict mode
2. Write tests for new features
3. Use conventional commits
4. Run linting and formatting before commits
5. Update documentation for API changes

## License

Private - Amrutam Healthcare Platform