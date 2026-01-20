module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/__tests__/**',
  ],
  moduleNameMapper: {
    '^@amrutam/types$': '<rootDir>/../../shared/types/src',
    '^@amrutam/utils$': '<rootDir>/../../shared/utils/src',
  },
  setupFilesAfterEnv: ['<rootDir>/../../jest.setup.js'],
};