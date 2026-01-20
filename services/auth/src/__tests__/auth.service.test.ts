import { AuthService } from '../auth.service';
import { DatabaseConnection } from '@amrutam/utils';
import { AuthConfig } from '../types';

// Mock database for testing
const mockDb = {
  query: jest.fn(),
  transaction: jest.fn(),
} as unknown as DatabaseConnection;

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

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService(mockDb, testConfig);
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a new patient user successfully', async () => {
      // Mock database responses
      (mockDb.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [] }) // No existing user
        .mockResolvedValueOnce({ rows: [{ id: 'test-user-id' }] }); // Insert success

      (mockDb.transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockClient = {
          query: jest.fn().mockResolvedValue({ rows: [{ id: 'test-user-id' }] })
        };
        return await callback(mockClient);
      });

      const registerRequest = {
        email: 'test@example.com',
        password: 'TestPassword123!',
        role: 'PATIENT' as const,
        firstName: 'John',
        lastName: 'Doe'
      };

      const result = await authService.register(registerRequest);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe(registerRequest.email);
      expect(result.user.role).toBe('PATIENT');
      expect(result.mfaRequired).toBeUndefined();
    });

    it('should register a doctor with MFA setup', async () => {
      // Mock database responses
      (mockDb.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [] }) // No existing user
        .mockResolvedValueOnce({ rows: [{ id: 'test-doctor-id' }] }); // Insert success

      (mockDb.transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockClient = {
          query: jest.fn().mockResolvedValue({ rows: [{ id: 'test-doctor-id' }] })
        };
        return await callback(mockClient);
      });

      const registerRequest = {
        email: 'doctor@example.com',
        password: 'DoctorPassword123!',
        role: 'DOCTOR' as const,
        firstName: 'Dr. Jane',
        lastName: 'Smith'
      };

      const result = await authService.register(registerRequest);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe(registerRequest.email);
      expect(result.user.role).toBe('DOCTOR');
      expect(result.user.mfaEnabled).toBe(true);
      expect(result.mfaRequired).toBe(true);
      expect(result).toHaveProperty('mfaSecret');
      expect(result).toHaveProperty('mfaQrCode');
    });

    it('should throw error for duplicate email', async () => {
      // Mock existing user
      (mockDb.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ id: 'existing-user-id', email: 'test@example.com' }]
      });

      const registerRequest = {
        email: 'test@example.com',
        password: 'TestPassword123!',
        role: 'PATIENT' as const,
        firstName: 'John',
        lastName: 'Doe'
      };

      await expect(authService.register(registerRequest)).rejects.toThrow('User already exists with this email');
    });

    it('should throw error for invalid input', async () => {
      const invalidRequest = {
        email: 'invalid-email',
        password: '123', // Too short
        role: 'PATIENT' as const,
        firstName: '',
        lastName: ''
      };

      await expect(authService.register(invalidRequest)).rejects.toThrow('Validation failed');
    });
  });

  describe('login', () => {
    it('should login patient successfully', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'PATIENT',
        mfaEnabled: false,
        passwordHash: '$2b$10$hashedpassword',
        firstName: 'John',
        lastName: 'Doe',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      (mockDb.query as jest.Mock).mockResolvedValueOnce({
        rows: [mockUser]
      });

      // Mock bcrypt compare
      const bcrypt = require('bcrypt');
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);

      const loginRequest = {
        email: 'test@example.com',
        password: 'TestPassword123!'
      };

      const result = await authService.login(loginRequest);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe(loginRequest.email);
      expect(result.mfaRequired).toBeUndefined();
    });

    it('should require MFA for doctor login', async () => {
      const mockDoctor = {
        id: 'test-doctor-id',
        email: 'doctor@example.com',
        role: 'DOCTOR',
        mfaEnabled: true,
        passwordHash: '$2b$10$hashedpassword',
        mfaSecret: 'test-secret',
        firstName: 'Dr. Jane',
        lastName: 'Smith',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      (mockDb.query as jest.Mock).mockResolvedValueOnce({
        rows: [mockDoctor]
      });

      // Mock bcrypt compare
      const bcrypt = require('bcrypt');
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);

      const loginRequest = {
        email: 'doctor@example.com',
        password: 'DoctorPassword123!'
      };

      const result = await authService.login(loginRequest);

      expect(result.mfaRequired).toBe(true);
      expect(result.accessToken).toBe('');
      expect(result.refreshToken).toBe('');
    });

    it('should throw error for invalid credentials', async () => {
      (mockDb.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const loginRequest = {
        email: 'nonexistent@example.com',
        password: 'TestPassword123!'
      };

      await expect(authService.login(loginRequest)).rejects.toThrow('Invalid credentials');
    });
  });
});