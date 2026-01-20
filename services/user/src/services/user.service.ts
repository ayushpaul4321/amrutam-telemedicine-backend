import { Pool } from 'pg';
import bcrypt from 'bcrypt';
import { User } from '@amrutam/types';
import { ValidationError, NotFoundError, ConflictError } from '@amrutam/utils';
import { UserRepository } from '../repositories/user.repository';
import { 
  UserProfile, 
  CreateUserRequest, 
  UpdateUserProfileRequest, 
  UserSearchQuery 
} from '../types';
import { 
  createUserSchema, 
  updateUserProfileSchema, 
  userSearchSchema, 
  uuidSchema 
} from '../validation';

export class UserService {
  private userRepository: UserRepository;

  constructor(private pool: Pool) {
    this.userRepository = new UserRepository(pool);
  }

  async createUser(userData: CreateUserRequest): Promise<User> {
    // Validate input
    const { error, value } = createUserSchema.validate(userData);
    if (error) {
      throw new ValidationError(error.details[0].message, error.details[0].path[0] as string);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(value.password, 12);

    // Create user (password will be stored in auth service)
    const user = await this.userRepository.createUser({
      ...value,
      password: hashedPassword
    });

    return user;
  }

  async getUserById(userId: string): Promise<User> {
    // Validate UUID
    const { error } = uuidSchema.validate(userId);
    if (error) {
      throw new ValidationError('Invalid user ID format');
    }

    const user = await this.userRepository.getUserById(userId);
    if (!user) {
      throw new NotFoundError('User', userId);
    }

    return user;
  }

  async getUserByEmail(email: string): Promise<User> {
    if (!email || typeof email !== 'string') {
      throw new ValidationError('Email is required');
    }

    const user = await this.userRepository.getUserByEmail(email);
    if (!user) {
      throw new NotFoundError('User', email);
    }

    return user;
  }

  async getUserProfile(userId: string): Promise<UserProfile> {
    // Validate UUID
    const { error } = uuidSchema.validate(userId);
    if (error) {
      throw new ValidationError('Invalid user ID format');
    }

    const profile = await this.userRepository.getUserProfile(userId);
    if (!profile) {
      throw new NotFoundError('User profile', userId);
    }

    return profile;
  }

  async updateUserProfile(userId: string, profileData: UpdateUserProfileRequest): Promise<UserProfile> {
    // Validate UUID
    const { error: uuidError } = uuidSchema.validate(userId);
    if (uuidError) {
      throw new ValidationError('Invalid user ID format');
    }

    // Validate profile data
    const { error, value } = updateUserProfileSchema.validate(profileData);
    if (error) {
      throw new ValidationError(error.details[0].message, error.details[0].path[0] as string);
    }

    // Check if user exists
    await this.getUserById(userId);

    return await this.userRepository.updateUserProfile(userId, value);
  }

  async searchUsers(query: UserSearchQuery): Promise<{ users: UserProfile[]; total: number; pagination: any }> {
    // Validate search query
    const { error, value } = userSearchSchema.validate(query);
    if (error) {
      throw new ValidationError(error.details[0].message, error.details[0].path[0] as string);
    }

    const result = await this.userRepository.searchUsers(value);

    const pagination = {
      page: value.page,
      limit: value.limit,
      total: result.total,
      totalPages: Math.ceil(result.total / value.limit)
    };

    return {
      users: result.users,
      total: result.total,
      pagination
    };
  }

  async deleteUser(userId: string): Promise<void> {
    // Validate UUID
    const { error } = uuidSchema.validate(userId);
    if (error) {
      throw new ValidationError('Invalid user ID format');
    }

    await this.userRepository.deleteUser(userId);
  }

  async updateUserMfaStatus(userId: string, mfaEnabled: boolean): Promise<void> {
    // Validate UUID
    const { error } = uuidSchema.validate(userId);
    if (error) {
      throw new ValidationError('Invalid user ID format');
    }

    // This would typically be handled by the auth service
    // For now, we'll just validate that the user exists
    await this.getUserById(userId);
  }

  async getUserStats(): Promise<{
    totalUsers: number;
    totalPatients: number;
    totalDoctors: number;
    totalAdmins: number;
    recentRegistrations: number;
  }> {
    try {
      const result = await this.pool.query(`
        SELECT 
          COUNT(*) as total_users,
          COUNT(CASE WHEN role = 'PATIENT' THEN 1 END) as total_patients,
          COUNT(CASE WHEN role = 'DOCTOR' THEN 1 END) as total_doctors,
          COUNT(CASE WHEN role = 'ADMIN' THEN 1 END) as total_admins,
          COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END) as recent_registrations
        FROM users
      `);

      const stats = result.rows[0];
      return {
        totalUsers: parseInt(stats.total_users),
        totalPatients: parseInt(stats.total_patients),
        totalDoctors: parseInt(stats.total_doctors),
        totalAdmins: parseInt(stats.total_admins),
        recentRegistrations: parseInt(stats.recent_registrations)
      };
    } catch (error) {
      throw new Error('Failed to get user statistics');
    }
  }

  async validateUserExists(userId: string): Promise<boolean> {
    try {
      await this.getUserById(userId);
      return true;
    } catch (error) {
      if (error instanceof NotFoundError) {
        return false;
      }
      throw error;
    }
  }

  async getUsersByRole(role: User['role']): Promise<UserProfile[]> {
    const result = await this.userRepository.searchUsers({
      role,
      page: 1,
      limit: 1000, // Get all users of this role
      sortBy: 'createdAt',
      sortOrder: 'desc'
    });

    return result.users;
  }
}