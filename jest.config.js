module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/services', '<rootDir>/shared'],
  testMatch: [
    '**/__tests__/**/*.ts',
    '**/?(*.)+(spec|test).ts'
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
  moduleNameMapping: {
    '^@amrutam/types$': '<rootDir>/shared/types/src',
    '^@amrutam/utils$': '<rootDir>/shared/utils/src',
    '^@amrutam/auth-service$': '<rootDir>/services/auth/src',
    '^@amrutam/booking-service$': '<rootDir>/services/booking/src',
    '^@amrutam/user-service$': '<rootDir>/services/user/src',
    '^@amrutam/consultation-service$': '<rootDir>/services/consultation/src',
  },
  testTimeout: 30000,
  maxWorkers: 4,
};