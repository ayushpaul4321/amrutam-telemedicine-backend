# API Gateway Service

The API Gateway service provides a single entry point for all client requests to the Amrutam Telemedicine Platform. It handles authentication, authorization, rate limiting, request validation, and routing to backend services.

## Features

- **Authentication & Authorization**: JWT-based authentication with role-based access control
- **Rate Limiting**: Per-user and per-IP rate limiting with different tiers for sensitive operations
- **Request Validation**: OpenAPI schema validation for all incoming requests
- **Security Headers**: Comprehensive security headers using Helmet.js
- **CORS Support**: Configurable CORS policies for cross-origin requests
- **Request Routing**: Intelligent routing to backend microservices
- **Health Checks**: Health monitoring for all backend services
- **Observability**: Structured logging with correlation IDs
- **Error Handling**: Standardized error responses with proper HTTP status codes

## Architecture

The gateway acts as a reverse proxy that:
1. Validates and authenticates incoming requests
2. Applies rate limiting and security policies
3. Routes requests to appropriate backend services
4. Aggregates responses and handles errors

## Configuration

### Environment Variables

```bash
# Gateway Configuration
PORT=3000
NODE_ENV=development

# JWT Configuration
JWT_SECRET=your-jwt-secret-key
JWT_EXPIRES_IN=15m

# Service URLs
AUTH_SERVICE_URL=http://localhost:3001
USER_SERVICE_URL=http://localhost:3002
BOOKING_SERVICE_URL=http://localhost:3003
CONSULTATION_SERVICE_URL=http://localhost:3004
AUDIT_SERVICE_URL=http://localhost:3005
NOTIFICATION_SERVICE_URL=http://localhost:3006

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
RATE_LIMIT_MAX_REQUESTS_PER_IP=1000

# CORS Configuration
CORS_ORIGIN=http://localhost:3000,http://localhost:3001

# Logging
LOG_LEVEL=info
```

## API Routes

### Public Routes (No Authentication Required)

- `GET /health` - Gateway health check
- `GET /ready` - Readiness probe
- `GET /live` - Liveness probe
- `GET /api/docs` - API documentation
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/doctors` - Public doctor search
- `GET /api/availability` - Public availability check

### Protected Routes (Authentication Required)

#### User Management
- `GET /api/users/:userId` - Get user profile (own profile or admin)
- `PUT /api/users/:userId` - Update user profile (own profile or admin)
- `GET /api/users` - List users (admin only)

#### Booking Management
- `POST /api/bookings` - Create booking (requires idempotency key)
- `GET /api/bookings` - List user bookings
- `PUT /api/bookings/:id` - Update booking
- `DELETE /api/bookings/:id` - Cancel booking

#### Consultation Management (Doctors & Patients)
- `GET /api/consultations` - List consultations
- `POST /api/consultations` - Create consultation
- `PUT /api/consultations/:id` - Update consultation
- `GET /api/prescriptions` - List prescriptions
- `POST /api/prescriptions` - Create prescription

#### Audit Management (Admin Only)
- `GET /api/audit` - Query audit logs (strict rate limiting)

## Security Features

### Authentication
- JWT-based authentication with configurable expiration
- Multi-factor authentication support for doctors
- Role-based access control (PATIENT, DOCTOR, ADMIN)

### Rate Limiting
- **Global Rate Limit**: 1000 requests per IP per 15 minutes
- **User Rate Limit**: 100 requests per user per 15 minutes
- **Strict Rate Limit**: 5 requests per user per 15 minutes (sensitive operations)

### Security Headers
- Content Security Policy (CSP)
- HTTP Strict Transport Security (HSTS)
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- Referrer-Policy: strict-origin-when-cross-origin

### Request Validation
- JSON schema validation for request bodies
- Query parameter validation
- Path parameter validation (UUID format for IDs)
- Content-Type validation for POST/PUT requests

## Health Monitoring

### Health Check Endpoints

- `GET /health` - Overall gateway and service health
- `GET /health/:serviceName` - Individual service health
- `GET /ready` - Kubernetes readiness probe
- `GET /live` - Kubernetes liveness probe

### Health Check Response Format

```json
{
  "status": "healthy|degraded|unhealthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "services": [
    {
      "service": "auth-service",
      "status": "healthy",
      "responseTime": 45,
      "error": null
    }
  ],
  "uptime": 3600
}
```

## Error Handling

All errors follow a standardized format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "correlationId": "req-123e4567-e89b-12d3-a456-426614174000",
    "details": {
      "additionalInfo": "value"
    }
  }
}
```

### Common Error Codes

- `MISSING_TOKEN` - Authentication token not provided
- `INVALID_TOKEN` - Authentication token is invalid or expired
- `FORBIDDEN` - Insufficient permissions for the requested resource
- `VALIDATION_ERROR` - Request validation failed
- `RATE_LIMIT_EXCEEDED` - Rate limit exceeded
- `PROXY_ERROR` - Backend service unavailable
- `ROUTE_NOT_FOUND` - Requested endpoint does not exist

## Development

### Running Locally

```bash
# Install dependencies
npm install

# Start in development mode
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch
```

### Docker

```bash
# Build Docker image
docker build -t amrutam/gateway-service .

# Run container
docker run -p 3000:3000 --env-file .env amrutam/gateway-service
```

## Monitoring and Observability

### Logging
- Structured JSON logging with Winston
- Correlation IDs for request tracing
- Request/response logging with performance metrics
- Error logging with stack traces

### Metrics
- Request count and response time metrics
- Error rate monitoring
- Rate limiting metrics
- Health check metrics

### Tracing
- Request correlation IDs
- Service-to-service request tracing
- Performance monitoring

## Production Deployment

### Kubernetes Deployment

The service includes health check endpoints for Kubernetes:
- Readiness probe: `GET /ready`
- Liveness probe: `GET /live`

### Environment Considerations

1. **Security**: Ensure JWT secrets are properly secured
2. **Rate Limiting**: Adjust rate limits based on expected traffic
3. **CORS**: Configure appropriate CORS origins for production
4. **Logging**: Set appropriate log levels for production
5. **Health Checks**: Configure service URLs for health monitoring

### Scaling

The gateway is stateless and can be horizontally scaled. Consider:
- Load balancer configuration
- Session affinity (not required due to stateless design)
- Rate limiting coordination across instances
- Health check configuration for multiple instances

## Troubleshooting

### Common Issues

1. **Service Unavailable (502)**: Backend service is down or unreachable
2. **Rate Limited (429)**: Client is exceeding rate limits
3. **Authentication Failed (401)**: Invalid or expired JWT token
4. **Validation Error (400)**: Request doesn't match expected schema

### Debugging

1. Check correlation IDs in logs for request tracing
2. Verify service health using `/health` endpoints
3. Check rate limiting headers in responses
4. Validate JWT tokens using online JWT decoders
5. Review request/response logs for validation errors