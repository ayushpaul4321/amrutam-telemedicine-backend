module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/services', '<rootDir>/shared'],
  testMatch: [
    '**/__tests__/**/*.ts',
    '**/?(*.)+(spec|test).ts'
  ],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '\\.d\\.ts$'
  ],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'services/**/*.ts',
    'shared/**/*.ts',
    '!**/*.d.ts',
    '!**/node_modules/**',
    '!**/dist/**',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@amrutam/types$': '<rootDir>/shared/types/src',
    '^@amrutam/utils$': '<rootDir>/shared/utils/src',
    '^@amrutam/auth-service$': '<rootDir>/services/auth/src',
    '^@amrutam/booking-service$': '<rootDir>/services/booking/src',
    '^@amrutam/user-service$': '<rootDir>/services/user/src',
    '^@amrutam/consultation-service$': '<rootDir>/services/consultation/src',
    '^@opentelemetry/api$': '<rootDir>/__mocks__/@opentelemetry/api.js',
    '^@opentelemetry/sdk-node$': '<rootDir>/__mocks__/@opentelemetry/sdk-node.js',
    '^@opentelemetry/auto-instrumentations-node$': '<rootDir>/__mocks__/@opentelemetry/auto-instrumentations-node.js',
    '^@opentelemetry/exporter-jaeger$': '<rootDir>/__mocks__/@opentelemetry/exporter-jaeger.js',
    '^@opentelemetry/exporter-prometheus$': '<rootDir>/__mocks__/@opentelemetry/exporter-prometheus.js',
  },
  testTimeout: 30000,
  maxWorkers: 4,
};