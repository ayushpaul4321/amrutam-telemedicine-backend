import { Request, Response, NextFunction } from 'express';
import { UserService } from '../services/user.service';
import { ValidationError, NotFoundError, ConflictError } from '@amrutam/utils';
import { ApiResponse, PaginatedResponse } from '@amrutam/types';
import { UserProfile, CreateUserRequest, UpdateUserProfileRequest, UserSearchQuery } from '../types';

export class UserController {
  constructor(private userService: UserService) {}

  createUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userData: CreateUserRequest = req.body;
      const user = await this.userService.createUser(userData);

      const response: ApiResponse = {
        success: true,
        data: user
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };

  getUserById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const user = await this.userService.getUserById(userId);

      const response: ApiResponse = {
        success: true,
        data: user
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getUserProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const profile = await this.userService.getUserProfile(userId);

      const response: ApiResponse<UserProfile> = {
        success: true,
        data: profile
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  updateUserProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const profileData: UpdateUserProfileRequest = req.body;
      
      const updatedProfile = await this.userService.updateUserProfile(userId, profileData);

      const response: ApiResponse<UserProfile> = {
        success: true,
        data: updatedProfile
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  searchUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query: UserSearchQuery = req.query as any;
      const result = await this.userService.searchUsers(query);

      const response: PaginatedResponse<UserProfile> = {
        success: true,
        data: result.users,
        pagination: result.pagination
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  deleteUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      await this.userService.deleteUser(userId);

      const response: ApiResponse = {
        success: true,
        data: { message: 'User deleted successfully' }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getUserStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.userService.getUserStats();

      const response: ApiResponse = {
        success: true,
        data: stats
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getCurrentUserProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Assuming user ID is available in req.user from authentication middleware
      const userId = (req as any).user?.userId;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const profile = await this.userService.getUserProfile(userId);

      const response: ApiResponse<UserProfile> = {
        success: true,
        data: profile
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  updateCurrentUserProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const profileData: UpdateUserProfileRequest = req.body;
      const updatedProfile = await this.userService.updateUserProfile(userId, profileData);

      const response: ApiResponse<UserProfile> = {
        success: true,
        data: updatedProfile
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getUsersByRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { role } = req.params;
      
      if (!['PATIENT', 'DOCTOR', 'ADMIN'].includes(role)) {
        throw new ValidationError('Invalid role specified');
      }

      const users = await this.userService.getUsersByRole(role as any);

      const response: ApiResponse<UserProfile[]> = {
        success: true,
        data: users
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  validateUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const exists = await this.userService.validateUserExists(userId);

      const response: ApiResponse = {
        success: true,
        data: { exists }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };
}