// Mock observability module for tests
module.exports = {
  // Mock metrics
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

  // Mock functions
  createSpan: jest.fn((name, fn) => {
    const mockSpan = {
      setAttributes: jest.fn(),
      setStatus: jest.fn(),
      recordException: jest.fn(),
      end: jest.fn(),
    };
    return fn(mockSpan);
  }),
  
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