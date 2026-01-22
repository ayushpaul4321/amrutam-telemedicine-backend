import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import { PrometheusExporter } from '@opentelemetry/exporter-prometheus';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { trace, context, SpanStatusCode, SpanKind } from '@opentelemetry/api';
import { register, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client';
import winston from 'winston';
import { v4 as uuidv4 } from 'uuid';

// Correlation ID context key
const CORRELATION_ID_KEY = 'correlationId';

// Custom metrics
export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code', 'service'],
});

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code', 'service'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5],
});

export const databaseOperationsTotal = new Counter({
  name: 'database_operations_total',
  help: 'Total number of database operations',
  labelNames: ['operation', 'table', 'status', 'service'],
});

export const databaseOperationDuration = new Histogram({
  name: 'database_operation_duration_seconds',
  help: 'Duration of database operations in seconds',
  labelNames: ['operation', 'table', 'service'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.2, 0.5, 1, 2],
});

export const cacheOperationsTotal = new Counter({
  name: 'cache_operations_total',
  help: 'Total number of cache operations',
  labelNames: ['operation', 'status', 'service'],
});

export const activeConnections = new Gauge({
  name: 'active_connections',
  help: 'Number of active connections',
  labelNames: ['type', 'service'],
});

export const businessMetricsTotal = new Counter({
  name: 'business_metrics_total',
  help: 'Business-specific metrics',
  labelNames: ['metric_type', 'service'],
});

// Initialize OpenTelemetry
export function initializeTracing(serviceName: string): NodeSDK {
  const jaegerExporter = new JaegerExporter({
    endpoint: process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces',
  });

  const prometheusExporter = new PrometheusExporter({
    port: parseInt(process.env.PROMETHEUS_PORT || '9464'),
  });

  const sdk = new NodeSDK({
    resource: new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: serviceName,
      [SemanticResourceAttributes.SERVICE_VERSION]: process.env.SERVICE_VERSION || '1.0.0',
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development',
    }),
    traceExporter: jaegerExporter,
    metricReader: prometheusExporter,
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': {
          enabled: false, // Disable file system instrumentation to reduce noise
        },
      }),
    ],
  });

  sdk.start();
  
  // Collect default Node.js metrics
  collectDefaultMetrics({ prefix: `${serviceName}_` });
  
  return sdk;
}

// Structured logger with correlation ID support
export function createLogger(serviceName: string): winston.Logger {
  const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.json(),
      winston.format.printf((info) => {
        const correlationId = getCorrelationId();
        return JSON.stringify({
          timestamp: info.timestamp,
          level: info.level,
          message: info.message,
          service: serviceName,
          correlationId,
          traceId: trace.getActiveSpan()?.spanContext().traceId,
          spanId: trace.getActiveSpan()?.spanContext().spanId,
          ...info,
        });
      })
    ),
    transports: [
      new winston.transports.Console(),
      new winston.transports.File({
        filename: `logs/${serviceName}-error.log`,
        level: 'error',
      }),
      new winston.transports.File({
        filename: `logs/${serviceName}-combined.log`,
      }),
    ],
  });

  return logger;
}

// Correlation ID management
export function generateCorrelationId(): string {
  return uuidv4();
}

export function setCorrelationId(correlationId: string): void {
  context.active().setValue(CORRELATION_ID_KEY, correlationId);
}

export function getCorrelationId(): string | undefined {
  return context.active().getValue(CORRELATION_ID_KEY) as string | undefined;
}

// Express middleware for correlation ID
export function correlationIdMiddleware() {
  return (req: any, res: any, next: any) => {
    const correlationId = req.headers['x-correlation-id'] || generateCorrelationId();
    setCorrelationId(correlationId);
    res.setHeader('x-correlation-id', correlationId);
    req.correlationId = correlationId;
    next();
  };
}

// Express middleware for metrics collection
export function metricsMiddleware(serviceName: string) {
  return (req: any, res: any, next: any) => {
    const start = Date.now();
    
    res.on('finish', () => {
      const duration = (Date.now() - start) / 1000;
      const route = req.route?.path || req.path || 'unknown';
      
      httpRequestsTotal
        .labels(req.method, route, res.statusCode.toString(), serviceName)
        .inc();
      
      httpRequestDuration
        .labels(req.method, route, res.statusCode.toString(), serviceName)
        .observe(duration);
    });
    
    next();
  };
}

// Database operation tracking
export function trackDatabaseOperation<T>(
  operation: string,
  table: string,
  serviceName: string,
  fn: () => Promise<T>
): Promise<T> {
  const start = Date.now();
  
  return fn()
    .then((result) => {
      const duration = (Date.now() - start) / 1000;
      databaseOperationsTotal
        .labels(operation, table, 'success', serviceName)
        .inc();
      databaseOperationDuration
        .labels(operation, table, serviceName)
        .observe(duration);
      return result;
    })
    .catch((error) => {
      const duration = (Date.now() - start) / 1000;
      databaseOperationsTotal
        .labels(operation, table, 'error', serviceName)
        .inc();
      databaseOperationDuration
        .labels(operation, table, serviceName)
        .observe(duration);
      throw error;
    });
}

// Cache operation tracking
export function trackCacheOperation<T>(
  operation: string,
  serviceName: string,
  fn: () => Promise<T>
): Promise<T> {
  return fn()
    .then((result) => {
      cacheOperationsTotal
        .labels(operation, 'success', serviceName)
        .inc();
      return result;
    })
    .catch((error) => {
      cacheOperationsTotal
        .labels(operation, 'error', serviceName)
        .inc();
      throw error;
    });
}

// Business metrics tracking
export function trackBusinessMetric(metricType: string, serviceName: string): void {
  businessMetricsTotal
    .labels(metricType, serviceName)
    .inc();
}

// Custom span creation with error handling
export function createSpan<T>(
  name: string,
  fn: (span: any) => Promise<T>,
  kind: SpanKind = SpanKind.INTERNAL
): Promise<T> {
  const tracer = trace.getTracer('amrutam-telemedicine');
  
  return tracer.startActiveSpan(name, { kind }, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : 'Unknown error',
      });
      span.recordException(error as Error);
      throw error;
    } finally {
      span.end();
    }
  });
}

// Health check metrics
export function updateHealthMetrics(serviceName: string, healthy: boolean): void {
  const healthGauge = new Gauge({
    name: 'service_health',
    help: 'Service health status (1 = healthy, 0 = unhealthy)',
    labelNames: ['service'],
  });
  
  healthGauge.labels(serviceName).set(healthy ? 1 : 0);
}

// Performance SLA tracking
export function trackSLACompliance(
  operation: string,
  duration: number,
  threshold: number,
  serviceName: string
): void {
  const slaComplianceGauge = new Gauge({
    name: 'sla_compliance',
    help: 'SLA compliance (1 = compliant, 0 = non-compliant)',
    labelNames: ['operation', 'service'],
  });
  
  slaComplianceGauge
    .labels(operation, serviceName)
    .set(duration <= threshold ? 1 : 0);
}

// Alert thresholds
export const ALERT_THRESHOLDS = {
  HTTP_ERROR_RATE: 0.05, // 5% error rate
  HTTP_P95_LATENCY_READ: 0.2, // 200ms for reads
  HTTP_P95_LATENCY_WRITE: 0.5, // 500ms for writes
  DATABASE_ERROR_RATE: 0.01, // 1% database error rate
  CACHE_MISS_RATE: 0.3, // 30% cache miss rate
  MEMORY_USAGE: 0.8, // 80% memory usage
  CPU_USAGE: 0.8, // 80% CPU usage
};

// Export Prometheus registry for metrics endpoint
export { register as prometheusRegister };