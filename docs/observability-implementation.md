# Amrutam Telemedicine Platform - Observability Implementation

## Overview

This document describes the comprehensive observability implementation for the Amrutam Telemedicine Platform, covering metrics collection, structured logging, distributed tracing, monitoring dashboards, and alerting.

## Architecture

### Observability Stack Components

1. **Prometheus** - Metrics collection and storage
2. **Grafana** - Visualization and dashboards
3. **Jaeger** - Distributed tracing
4. **AlertManager** - Alert routing and notification
5. **Node Exporter** - System metrics
6. **PostgreSQL Exporter** - Database metrics
7. **Redis Exporter** - Cache metrics

### Service Integration

All microservices are instrumented with:
- OpenTelemetry for distributed tracing
- Prometheus metrics collection
- Structured JSON logging with correlation IDs
- Health check endpoints
- Business metrics tracking

## Implementation Details

### 1. Prometheus Metrics Collection

**Custom Metrics Implemented:**

```typescript
// HTTP Request Metrics
http_requests_total - Counter for total HTTP requests
http_request_duration_seconds - Histogram for request latency

// Database Metrics
database_operations_total - Counter for database operations
database_operation_duration_seconds - Histogram for database latency

// Cache Metrics
cache_operations_total - Counter for cache operations

// Business Metrics
business_metrics_total - Counter for business-specific events
active_connections - Gauge for connection pool usage
service_health - Gauge for service health status
sla_compliance - Gauge for SLA compliance tracking
```

**Metrics Endpoints:**
- All services expose metrics at `/metrics`
- Prometheus scrapes every 10 seconds
- Custom business metrics track booking failures, auth failures, etc.

### 2. Structured JSON Logging

**Log Format:**
```json
{
  "timestamp": "2024-01-23T10:30:00.000Z",
  "level": "info",
  "message": "HTTP Request",
  "service": "booking-service",
  "correlationId": "req-123e4567-e89b-12d3-a456-426614174000",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "spanId": "00f067aa0ba902b7",
  "method": "POST",
  "path": "/api/v1/bookings",
  "statusCode": 201,
  "duration": 150,
  "ip": "192.168.1.100"
}
```

**Features:**
- Correlation IDs for request tracking
- Automatic trace/span ID inclusion
- Structured fields for easy parsing
- Log levels: error, warn, info, debug
- File and console output

### 3. OpenTelemetry Distributed Tracing

**Configuration:**
- Jaeger exporter for trace collection
- Auto-instrumentation for HTTP, database, Redis
- Custom spans for business operations
- Trace correlation across services

**Trace Context:**
- Automatic propagation via HTTP headers
- Custom span creation for critical operations
- Error recording and status tracking
- Performance measurement

### 4. Grafana Dashboards

**Overview Dashboard (`amrutam-overview.json`):**
- HTTP request rate across services
- Error rate monitoring
- P95 latency tracking
- Database operation metrics
- Cache hit rate
- Business metrics visualization

**Service Details Dashboard (`service-details.json`):**
- Per-service health status
- SLA compliance tracking
- Response time distribution
- Memory and CPU usage
- Database operation latency
- Active connections monitoring

### 5. Alerting Configuration

**Alert Rules (`alerts.yml`):**

```yaml
# Performance Alerts
- HighHTTPErrorRate (>5% error rate)
- HighReadLatency (P95 >200ms)
- HighWriteLatency (P95 >500ms)
- HighDatabaseLatency (P95 >1s)

# Resource Alerts
- HighMemoryUsage (>80%)
- HighCPUUsage (>80%)
- DatabaseConnectionPoolExhaustion (>90%)

# Business Logic Alerts
- BookingFailureSpike (>10 failures/5min)
- AuthenticationFailureSpike (>20 failures/5min)

# Health Alerts
- ServiceDown (health check fails)
- SLAViolation (<95% compliance)
```

**Alert Routing:**
- Critical alerts: Immediate notification
- Warning alerts: 30-minute intervals
- Email and Slack integration
- Escalation policies

## Service-Specific Implementation

### Auth Service
- JWT token validation metrics
- MFA success/failure tracking
- Rate limiting metrics
- Authentication attempt logging

### User Service
- Profile operation metrics
- Doctor verification tracking
- Search performance metrics
- Cache hit/miss rates

### Booking Service
- Booking success/failure rates
- Slot availability metrics
- Concurrency control tracking
- Event publication metrics

### Consultation Service
- Consultation lifecycle metrics
- Prescription creation tracking
- PHI encryption metrics
- Medical data access logging

### Audit Service
- Audit log creation metrics
- Encryption performance tracking
- Query performance metrics
- Compliance reporting

### Notification Service
- Email delivery metrics
- Template rendering performance
- Event processing metrics
- SMTP connection health

## Performance SLA Monitoring

### SLA Thresholds
- Read operations: P95 < 200ms
- Write operations: P95 < 500ms
- Database operations: P95 < 1s
- Cache operations: P95 < 10ms
- Service availability: >99.95%

### Compliance Tracking
- Real-time SLA compliance calculation
- Historical compliance reporting
- Threshold breach alerting
- Performance trend analysis

## Health Checks

### Service Health Endpoints
All services implement `/health` endpoints that check:
- Database connectivity
- Cache connectivity (if applicable)
- Event bus connectivity (if applicable)
- External service dependencies

### Health Check Response Format
```json
{
  "success": true,
  "data": {
    "service": "booking-service",
    "status": "healthy",
    "timestamp": "2024-01-23T10:30:00.000Z",
    "version": "1.0.0",
    "checks": {
      "database": "healthy",
      "redis": "healthy",
      "eventBus": "healthy"
    }
  }
}
```

## Deployment and Operations

### Docker Compose Configuration
- Complete observability stack in `docker/docker-compose.yml`
- Service dependencies properly configured
- Volume mounts for persistent data
- Network isolation and communication

### Startup Sequence
1. Start monitoring infrastructure (Prometheus, Grafana, Jaeger)
2. Start core infrastructure (PostgreSQL, Redis)
3. Start microservices with health checks
4. Verify observability integration

### Environment Variables
```bash
# Observability Configuration
LOG_LEVEL=info
JAEGER_ENDPOINT=http://jaeger:14268/api/traces
PROMETHEUS_PORT=9464
SERVICE_VERSION=1.0.0

# Service-specific configuration
NODE_ENV=production
DB_HOST=postgres
REDIS_URL=redis://redis:6379
```

## Monitoring Best Practices

### Metrics Collection
- Use appropriate metric types (Counter, Gauge, Histogram)
- Include relevant labels for filtering
- Avoid high-cardinality labels
- Set reasonable retention policies

### Logging Guidelines
- Use structured logging consistently
- Include correlation IDs in all logs
- Log at appropriate levels
- Avoid logging sensitive data

### Tracing Strategy
- Trace critical business operations
- Include relevant span attributes
- Handle errors properly in spans
- Use sampling for high-volume operations

### Dashboard Design
- Focus on key business metrics
- Use appropriate visualization types
- Include SLA thresholds
- Provide drill-down capabilities

## Troubleshooting

### Common Issues
1. **Missing Metrics**: Check service health and Prometheus targets
2. **Trace Gaps**: Verify Jaeger configuration and network connectivity
3. **Alert Fatigue**: Review alert thresholds and routing rules
4. **Dashboard Errors**: Check Grafana data source configuration

### Debug Commands
```bash
# Check service health
curl http://localhost:3001/health

# View service metrics
curl http://localhost:3001/metrics

# Check Prometheus targets
curl http://localhost:9090/api/v1/targets

# View Grafana logs
docker logs amrutam-grafana
```

## Security Considerations

### Data Protection
- No PII/PHI in metrics or logs
- Secure communication between components
- Access control for monitoring interfaces
- Audit trail for monitoring access

### Network Security
- Internal network isolation
- TLS encryption for external access
- Authentication for monitoring interfaces
- Rate limiting on monitoring endpoints

## Future Enhancements

### Planned Improvements
1. **Advanced Analytics**: Machine learning for anomaly detection
2. **Cost Monitoring**: Resource usage and cost tracking
3. **User Experience Monitoring**: Real user monitoring (RUM)
4. **Synthetic Monitoring**: Proactive health checks
5. **Capacity Planning**: Predictive scaling recommendations

### Integration Opportunities
1. **APM Tools**: Integration with New Relic or Datadog
2. **Log Analysis**: ELK stack for advanced log analysis
3. **Incident Management**: PagerDuty or Opsgenie integration
4. **CI/CD Metrics**: Build and deployment monitoring
5. **Business Intelligence**: Integration with BI tools

## Conclusion

The comprehensive observability implementation provides:
- Complete visibility into system performance
- Proactive issue detection and alerting
- Detailed troubleshooting capabilities
- SLA compliance monitoring
- Business metrics tracking
- Security and compliance logging

This foundation enables reliable operation of the Amrutam Telemedicine Platform with healthcare-grade monitoring and observability.