module.exports = {
  trace: {
    getTracer: jest.fn(() => ({
      startActiveSpan: jest.fn((name, options, fn) => {
        const mockSpan = {
          setAttributes: jest.fn(),
          setStatus: jest.fn(),
          recordException: jest.fn(),
          end: jest.fn(),
        };
        return fn(mockSpan);
      }),
    })),
  },
  context: {
    active: jest.fn(),
    with: jest.fn(),
  },
  SpanStatusCode: {
    OK: 1,
    ERROR: 2,
  },
  SpanKind: {
    INTERNAL: 0,
    SERVER: 1,
    CLIENT: 2,
  },
};