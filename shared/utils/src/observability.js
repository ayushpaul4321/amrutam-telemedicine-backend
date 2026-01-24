"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.prometheusRegister = exports.ALERT_THRESHOLDS = exports.businessMetricsTotal = exports.activeConnections = exports.cacheOperationsTotal = exports.databaseOperationDuration = exports.databaseOperationsTotal = exports.httpRequestDuration = exports.httpRequestsTotal = void 0;
exports.initializeTracing = initializeTracing;
exports.createLogger = createLogger;
exports.generateCorrelationId = generateCorrelationId;
exports.setCorrelationId = setCorrelationId;
exports.getCorrelationId = getCorrelationId;
exports.correlationIdMiddleware = correlationIdMiddleware;
exports.metricsMiddleware = metricsMiddleware;
exports.trackDatabaseOperation = trackDatabaseOperation;
exports.trackCacheOperation = trackCacheOperation;
exports.trackBusinessMetric = trackBusinessMetric;
exports.createSpan = createSpan;
exports.updateHealthMetrics = updateHealthMetrics;
exports.trackSLACompliance = trackSLACompliance;
const sdk_node_1 = require("@opentelemetry/sdk-node");
const auto_instrumentations_node_1 = require("@opentelemetry/auto-instrumentations-node");
const exporter_jaeger_1 = require("@opentelemetry/exporter-jaeger");
const exporter_prometheus_1 = require("@opentelemetry/exporter-prometheus");
const resources_1 = require("@opentelemetry/resources");
const semantic_conventions_1 = require("@opentelemetry/semantic-conventions");
const api_1 = require("@opentelemetry/api");
const prom_client_1 = require("prom-client");
Object.defineProperty(exports, "prometheusRegister", { enumerable: true, get: function () { return prom_client_1.register; } });
const winston_1 = __importDefault(require("winston"));
const uuid_1 = require("uuid");
// Correlation ID context key
const CORRELATION_ID_KEY = 'correlationId';
// Custom metrics
exports.httpRequestsTotal = new prom_client_1.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code', 'service'],
});
exports.httpRequestDuration = new prom_client_1.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code', 'service'],
    buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5],
});
exports.databaseOperationsTotal = new prom_client_1.Counter({
    name: 'database_operations_total',
    help: 'Total number of database operations',
    labelNames: ['operation', 'table', 'status', 'service'],
});
exports.databaseOperationDuration = new prom_client_1.Histogram({
    name: 'database_operation_duration_seconds',
    help: 'Duration of database operations in seconds',
    labelNames: ['operation', 'table', 'service'],
    buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.2, 0.5, 1, 2],
});
exports.cacheOperationsTotal = new prom_client_1.Counter({
    name: 'cache_operations_total',
    help: 'Total number of cache operations',
    labelNames: ['operation', 'status', 'service'],
});
exports.activeConnections = new prom_client_1.Gauge({
    name: 'active_connections',
    help: 'Number of active connections',
    labelNames: ['type', 'service'],
});
exports.businessMetricsTotal = new prom_client_1.Counter({
    name: 'business_metrics_total',
    help: 'Business-specific metrics',
    labelNames: ['metric_type', 'service'],
});
// Initialize OpenTelemetry
function initializeTracing(serviceName) {
    const jaegerExporter = new exporter_jaeger_1.JaegerExporter({
        endpoint: process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces',
    });
    const prometheusExporter = new exporter_prometheus_1.PrometheusExporter({
        port: parseInt(process.env.PROMETHEUS_PORT || '9464'),
    });
    const sdk = new sdk_node_1.NodeSDK({
        resource: new resources_1.Resource({
            [semantic_conventions_1.SemanticResourceAttributes.SERVICE_NAME]: serviceName,
            [semantic_conventions_1.SemanticResourceAttributes.SERVICE_VERSION]: process.env.SERVICE_VERSION || '1.0.0',
            [semantic_conventions_1.SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development',
        }),
        traceExporter: jaegerExporter,
        metricReader: prometheusExporter,
        instrumentations: [
            (0, auto_instrumentations_node_1.getNodeAutoInstrumentations)({
                '@opentelemetry/instrumentation-fs': {
                    enabled: false, // Disable file system instrumentation to reduce noise
                },
            }),
        ],
    });
    sdk.start();
    // Collect default Node.js metrics
    (0, prom_client_1.collectDefaultMetrics)({ prefix: `${serviceName}_` });
    return sdk;
}
// Structured logger with correlation ID support
function createLogger(serviceName) {
    const logger = winston_1.default.createLogger({
        level: process.env.LOG_LEVEL || 'info',
        format: winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.errors({ stack: true }), winston_1.default.format.json(), winston_1.default.format.printf((info) => {
            const correlationId = getCorrelationId();
            return JSON.stringify({
                timestamp: info.timestamp,
                level: info.level,
                message: info.message,
                service: serviceName,
                correlationId,
                traceId: api_1.trace.getActiveSpan()?.spanContext().traceId,
                spanId: api_1.trace.getActiveSpan()?.spanContext().spanId,
                ...info,
            });
        })),
        transports: [
            new winston_1.default.transports.Console(),
            new winston_1.default.transports.File({
                filename: `logs/${serviceName}-error.log`,
                level: 'error',
            }),
            new winston_1.default.transports.File({
                filename: `logs/${serviceName}-combined.log`,
            }),
        ],
    });
    return logger;
}
// Correlation ID management
function generateCorrelationId() {
    return (0, uuid_1.v4)();
}
function setCorrelationId(correlationId) {
    api_1.context.active().setValue(CORRELATION_ID_KEY, correlationId);
}
function getCorrelationId() {
    return api_1.context.active().getValue(CORRELATION_ID_KEY);
}
// Express middleware for correlation ID
function correlationIdMiddleware() {
    return (req, res, next) => {
        const correlationId = req.headers['x-correlation-id'] || generateCorrelationId();
        setCorrelationId(correlationId);
        res.setHeader('x-correlation-id', correlationId);
        req.correlationId = correlationId;
        next();
    };
}
// Express middleware for metrics collection
function metricsMiddleware(serviceName) {
    return (req, res, next) => {
        const start = Date.now();
        res.on('finish', () => {
            const duration = (Date.now() - start) / 1000;
            const route = req.route?.path || req.path || 'unknown';
            exports.httpRequestsTotal
                .labels(req.method, route, res.statusCode.toString(), serviceName)
                .inc();
            exports.httpRequestDuration
                .labels(req.method, route, res.statusCode.toString(), serviceName)
                .observe(duration);
        });
        next();
    };
}
// Database operation tracking
function trackDatabaseOperation(operation, table, serviceName, fn) {
    const start = Date.now();
    return fn()
        .then((result) => {
        const duration = (Date.now() - start) / 1000;
        exports.databaseOperationsTotal
            .labels(operation, table, 'success', serviceName)
            .inc();
        exports.databaseOperationDuration
            .labels(operation, table, serviceName)
            .observe(duration);
        return result;
    })
        .catch((error) => {
        const duration = (Date.now() - start) / 1000;
        exports.databaseOperationsTotal
            .labels(operation, table, 'error', serviceName)
            .inc();
        exports.databaseOperationDuration
            .labels(operation, table, serviceName)
            .observe(duration);
        throw error;
    });
}
// Cache operation tracking
function trackCacheOperation(operation, serviceName, fn) {
    return fn()
        .then((result) => {
        exports.cacheOperationsTotal
            .labels(operation, 'success', serviceName)
            .inc();
        return result;
    })
        .catch((error) => {
        exports.cacheOperationsTotal
            .labels(operation, 'error', serviceName)
            .inc();
        throw error;
    });
}
// Business metrics tracking
function trackBusinessMetric(metricType, serviceName) {
    exports.businessMetricsTotal
        .labels(metricType, serviceName)
        .inc();
}
// Custom span creation with error handling
function createSpan(name, fn, kind = api_1.SpanKind.INTERNAL) {
    const tracer = api_1.trace.getTracer('amrutam-telemedicine');
    return tracer.startActiveSpan(name, { kind }, async (span) => {
        try {
            const result = await fn(span);
            span.setStatus({ code: api_1.SpanStatusCode.OK });
            return result;
        }
        catch (error) {
            span.setStatus({
                code: api_1.SpanStatusCode.ERROR,
                message: error instanceof Error ? error.message : 'Unknown error',
            });
            span.recordException(error);
            throw error;
        }
        finally {
            span.end();
        }
    });
}
// Health check metrics
function updateHealthMetrics(serviceName, healthy) {
    const healthGauge = new prom_client_1.Gauge({
        name: 'service_health',
        help: 'Service health status (1 = healthy, 0 = unhealthy)',
        labelNames: ['service'],
    });
    healthGauge.labels(serviceName).set(healthy ? 1 : 0);
}
// Performance SLA tracking
function trackSLACompliance(operation, duration, threshold, serviceName) {
    const slaComplianceGauge = new prom_client_1.Gauge({
        name: 'sla_compliance',
        help: 'SLA compliance (1 = compliant, 0 = non-compliant)',
        labelNames: ['operation', 'service'],
    });
    slaComplianceGauge
        .labels(operation, serviceName)
        .set(duration <= threshold ? 1 : 0);
}
// Alert thresholds
exports.ALERT_THRESHOLDS = {
    HTTP_ERROR_RATE: 0.05, // 5% error rate
    HTTP_P95_LATENCY_READ: 0.2, // 200ms for reads
    HTTP_P95_LATENCY_WRITE: 0.5, // 500ms for writes
    DATABASE_ERROR_RATE: 0.01, // 1% database error rate
    CACHE_MISS_RATE: 0.3, // 30% cache miss rate
    MEMORY_USAGE: 0.8, // 80% memory usage
    CPU_USAGE: 0.8, // 80% CPU usage
};
//# sourceMappingURL=observability.js.map