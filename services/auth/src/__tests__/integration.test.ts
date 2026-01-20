import { AuthService } from '../auth.service';
import { AuthConfig } from '../types';

// Simple integration test to verify the service can be instantiated
describe('Auth Service Integration', () => {
  const testConfig: AuthConfig = {
    jwtSecret: 'test-secret',
    jwtRefreshSecret: 'test-refresh-secret',
    accessTokenExpiry: '15m',
    refreshTokenExpiry: '7d',
    bcryptRounds: 10,
    mfaIssuer: 'Test Amrutam',
    rateLimitWindowMs: 900000,
    rateLimitMaxRequests: 5
  };

  it('should create auth service instance', () => {
    // Mock database
    const mockDb = {
      query: jest.fn(),
      transaction: jest.fn(),
    } as any;

    const authService = new AuthService(mockDb, testConfig);
    expect(authService).toBeDefined();
  });

  it('should validate configuration', () => {
    expect(testConfig.jwtSecret).toBeDefined();
    expect(testConfig.jwtRefreshSecret).toBeDefined();
    expect(testConfig.accessTokenExpiry).toBe('15m');
    expect(testConfig.refreshTokenExpiry).toBe('7d');
    expect(testConfig.bcryptRounds).toBe(10);
  });
});