import { Request, Response, NextFunction } from 'express';
import { DoctorService } from '../services/doctor.service';
import { ValidationError, NotFoundError, ConflictError } from '@amrutam/utils';
import { ApiResponse, PaginatedResponse } from '@amrutam/types';
import { 
  DoctorProfile, 
  CreateDoctorProfileRequest, 
  UpdateDoctorProfileRequest, 
  DoctorSearchQuery 
} from '../types';

export class DoctorController {
  constructor(private doctorService: DoctorService) {}

  createDoctorProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const doctorData: CreateDoctorProfileRequest = req.body;
      const profile = await this.doctorService.createDoctorProfile(doctorData);

      const response: ApiResponse<DoctorProfile> = {
        success: true,
        data: profile
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };

  getDoctorProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const profile = await this.doctorService.getDoctorProfile(userId);

      const response: ApiResponse<DoctorProfile> = {
        success: true,
        data: profile
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  updateDoctorProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const profileData: UpdateDoctorProfileRequest = req.body;
      
      const updatedProfile = await this.doctorService.updateDoctorProfile(userId, profileData);

      const response: ApiResponse<DoctorProfile> = {
        success: true,
        data: updatedProfile
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  searchDoctors = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query: DoctorSearchQuery = req.query as any;
      const result = await this.doctorService.searchDoctors(query);

      const response = {
        success: true,
        data: result.doctors,
        pagination: result.pagination,
        filters: result.filters
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getDoctorsBySpecialization = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { specialization } = req.params;
      const doctors = await this.doctorService.getDoctorsBySpecialization(specialization);

      const response: ApiResponse<DoctorProfile[]> = {
        success: true,
        data: doctors
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  verifyDoctorLicense = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const { verificationStatus, notes } = req.body;

      await this.doctorService.verifyDoctorLicense(userId, verificationStatus, notes);

      const response: ApiResponse = {
        success: true,
        data: { message: 'Doctor verification status updated successfully' }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getDoctorStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.doctorService.getDoctorStats();

      const response: ApiResponse = {
        success: true,
        data: stats
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getTopRatedDoctors = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const doctors = await this.doctorService.getTopRatedDoctors(limit);

      const response: ApiResponse<DoctorProfile[]> = {
        success: true,
        data: doctors
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getDoctorsRequiringVerification = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const doctors = await this.doctorService.getDoctorsRequiringVerification();

      const response: ApiResponse<DoctorProfile[]> = {
        success: true,
        data: doctors
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getCurrentDoctorProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const profile = await this.doctorService.getDoctorProfile(userId);

      const response: ApiResponse<DoctorProfile> = {
        success: true,
        data: profile
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  updateCurrentDoctorProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const profileData: UpdateDoctorProfileRequest = req.body;
      const updatedProfile = await this.doctorService.updateDoctorProfile(userId, profileData);

      const response: ApiResponse<DoctorProfile> = {
        success: true,
        data: updatedProfile
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  getAvailableSpecializations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const specializations = await this.doctorService.getAvailableSpecializations();

      const response: ApiResponse<string[]> = {
        success: true,
        data: specializations
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  validateDoctor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const exists = await this.doctorService.validateDoctorExists(userId);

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