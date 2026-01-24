// Jest setup file for global test configuration

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5433';
process.env.DB_NAME = 'amrutam_telemedicine_test';
process.env.DB_USER = 'postgres';
process.env.DB_PASSWORD = 'password';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.ENCRYPTION_KEY = 'test-encryption-key-32-characters';

// Global test timeout
jest.setTimeout(30000);

// Mock console methods in tests to reduce noise
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Mock the observability module
jest.mock('@amrutam/utils', () => {
  const originalModule = jest.requireActual('@amrutam/utils');
  return {
    ...originalModule,
    createSpan: jest.fn((name, fn) => {
      const mockSpan = {
        setAttributes: jest.fn(),
        setStatus: jest.fn(),
        recordException: jest.fn(),
        end: jest.fn(),
      };
      return fn(mockSpan);
    }),
    trackDatabaseOperation: jest.fn((operation, table, service, fn) => {
      if (typeof fn === 'function') {
        return fn();
      }
      return Promise.resolve({ rows: [] });
    }),
    trackBusinessMetric: jest.fn(),
    initializeTracing: jest.fn(() => ({
      start: jest.fn(),
      shutdown: jest.fn(),
    })),
    correlationIdMiddleware: jest.fn(() => (req, res, next) => next()),
    metricsMiddleware: jest.fn(() => (req, res, next) => next()),
    httpRequestsTotal: {
      inc: jest.fn(),
      labels: jest.fn(() => ({ inc: jest.fn() })),
    },
    httpRequestDuration: {
      observe: jest.fn(),
      labels: jest.fn(() => ({ observe: jest.fn() })),
    },
    databaseOperationsTotal: {
      inc: jest.fn(),
      labels: jest.fn(() => ({ inc: jest.fn() })),
    },
    databaseOperationDuration: {
      observe: jest.fn(),
      labels: jest.fn(() => ({ observe: jest.fn() })),
    },
    cacheOperationsTotal: {
      inc: jest.fn(),
      labels: jest.fn(() => ({ inc: jest.fn() })),
    },
    activeConnections: {
      set: jest.fn(),
      labels: jest.fn(() => ({ set: jest.fn() })),
    },
    initializeObservability: jest.fn(),
    shutdownObservability: jest.fn(),
    createLogger: jest.fn(() => ({
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    })),
    getCorrelationId: jest.fn(() => 'test-correlation-id'),
    setCorrelationId: jest.fn(),
    updateHealthMetrics: jest.fn(),
    trackSLACompliance: jest.fn(),
    recordDatabaseOperation: jest.fn(),
    recordCacheOperation: jest.fn(),
    recordHttpRequest: jest.fn(),
  };
});