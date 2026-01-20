import { Pool } from 'pg';
import { UserService } from '../services/user.service';
import { ValidationError, NotFoundError, ConflictError } from '@amrutam/utils';
import { CreateUserRequest, UpdateUserProfileRequest } from '../types';

// Mock the database pool
const mockPool = {
  connect: jest.fn(),
  query: jest.fn(),
  end: jest.fn(),
} as unknown as Pool;

const mockClient = {
  query: jest.fn(),
  release: jest.fn(),
};

describe('UserService', () => {
  let userService: UserService;

  beforeEach(() => {
    userService = new UserService(mockPool);
    jest.clearAllMocks();
    (mockPool.connect as jest.Mock).mockResolvedValue(mockClient);
  });

  describe('createUser', () => {
    it('should create a user successfully', async () => {
      const userData: CreateUserRequest = {
        email: 'test@example.com',
        password: 'password123',
        role: 'PATIENT',
        firstName: 'John',
        lastName: 'Doe'
      };

      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        role: 'PATIENT',
        mfaEnabled: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Mock database queries
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [] }) // Check existing user
        .mockResolvedValueOnce({ rows: [mockUser] }) // Insert user
        .mockResolvedValueOnce({ rows: [] }) // Insert profile
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await userService.createUser(userData);

      expect(result).toEqual(mockUser);
      expect(mockClient.query).toHaveBeenCalledTimes(3);
    });

    it('should throw ValidationError for invalid email', async () => {
      const userData: CreateUserRequest = {
        email: 'invalid-email',
        password: 'password123',
        role: 'PATIENT'
      };

      await expect(userService.createUser(userData)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for short password', async () => {
      const userData: CreateUserRequest = {
        email: 'test@example.com',
        password: '123',
        role: 'PATIENT'
      };

      await expect(userService.createUser(userData)).rejects.toThrow(ValidationError);
    });
  });

  describe('getUserById', () => {
    it('should return user when found', async () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      const mockUser = {
        id: userId,
        email: 'test@example.com',
        role: 'PATIENT',
        mfa_enabled: false,
        created_at: new Date(),
        updated_at: new Date()
      };

      (mockPool.query as jest.Mock).mockResolvedValue({ rows: [mockUser] });

      const result = await userService.getUserById(userId);

      expect(result).toEqual({
        id: mockUser.id,
        email: mockUser.email,
        role: mockUser.role,
        mfaEnabled: mockUser.mfa_enabled,
        createdAt: mockUser.created_at,
        updatedAt: mockUser.updated_at
      });
    });

    it('should throw NotFoundError when user not found', async () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      (mockPool.query as jest.Mock).mockResolvedValue({ rows: [] });

      await expect(userService.getUserById(userId)).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError for invalid UUID', async () => {
      const userId = 'invalid-uuid';

      await expect(userService.getUserById(userId)).rejects.toThrow(ValidationError);
    });
  });

  describe('updateUserProfile', () => {
    it('should update user profile successfully', async () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      const profileData: UpdateUserProfileRequest = {
        firstName: 'Jane',
        lastName: 'Smith',
        phone: '+1234567890'
      };

      const mockUser = {
        id: userId,
        email: 'test@example.com',
        role: 'PATIENT',
        mfa_enabled: false,
        created_at: new Date(),
        updated_at: new Date()
      };

      const mockProfile = {
        ...mockUser,
        mfaEnabled: mockUser.mfa_enabled,
        createdAt: mockUser.created_at,
        updatedAt: mockUser.updated_at,
        firstName: 'Jane',
        lastName: 'Smith',
        phone: '+1234567890'
      };

      // Mock getUserById
      (mockPool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });
      
      // Mock profile update transaction
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // UPDATE users
        .mockResolvedValueOnce({ rows: [{}] }) // UPSERT user_profiles
        .mockResolvedValueOnce(undefined); // COMMIT

      // Mock getUserProfile
      (mockPool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockProfile] });

      const result = await userService.updateUserProfile(userId, profileData);

      expect(result.firstName).toBe('Jane');
      expect(result.lastName).toBe('Smith');
      expect(result.phone).toBe('+1234567890');
    });

    it('should throw ValidationError for invalid phone number', async () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      const profileData: UpdateUserProfileRequest = {
        phone: 'invalid-phone'
      };

      await expect(userService.updateUserProfile(userId, profileData)).rejects.toThrow(ValidationError);
    });
  });

  describe('searchUsers', () => {
    it('should search users with default parameters', async () => {
      const mockUsers = [
        {
          id: 'user-1',
          email: 'user1@example.com',
          role: 'PATIENT',
          mfa_enabled: false,
          created_at: new Date(),
          updated_at: new Date(),
          first_name: 'John',
          last_name: 'Doe'
        }
      ];

      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: 1 }] }) // Count query
        .mockResolvedValueOnce({ rows: mockUsers }); // Data query

      const result = await userService.searchUsers({});

      expect(result.users).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(20);
    });

    it('should search users with filters', async () => {
      const query = {
        role: 'DOCTOR' as const,
        name: 'doctor',
        page: 2,
        limit: 10
      };

      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: 5 }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await userService.searchUsers(query);

      expect(result.pagination.page).toBe(2);
      expect(result.pagination.limit).toBe(10);
      expect(result.total).toBe(5);
    });
  });

  describe('getUserStats', () => {
    it('should return user statistics', async () => {
      const mockStats = {
        total_users: 100,
        total_patients: 80,
        total_doctors: 15,
        total_admins: 5,
        recent_registrations: 10
      };

      (mockPool.query as jest.Mock).mockResolvedValue({ rows: [mockStats] });

      const result = await userService.getUserStats();

      expect(result).toEqual({
        totalUsers: 100,
        totalPatients: 80,
        totalDoctors: 15,
        totalAdmins: 5,
        recentRegistrations: 10
      });
    });
  });
});