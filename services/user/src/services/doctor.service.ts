import { Pool } from 'pg';
import { ValidationError, NotFoundError, ConflictError } from '@amrutam/utils';
import { DoctorRepository } from '../repositories/doctor.repository';
import { UserService } from './user.service';
import { 
  DoctorProfile, 
  CreateDoctorProfileRequest, 
  UpdateDoctorProfileRequest, 
  DoctorSearchQuery,
  MEDICAL_SPECIALIZATIONS 
} from '../types';
import { 
  createDoctorProfileSchema, 
  updateDoctorProfileSchema, 
  doctorSearchSchema, 
  licenseVerificationSchema,
  uuidSchema 
} from '../validation';

export class DoctorService {
  private doctorRepository: DoctorRepository;
  private userService: UserService;

  constructor(private pool: Pool) {
    this.doctorRepository = new DoctorRepository(pool);
    this.userService = new UserService(pool);
  }

  async createDoctorProfile(doctorData: CreateDoctorProfileRequest): Promise<DoctorProfile> {
    // Validate input
    const { error, value } = createDoctorProfileSchema.validate(doctorData);
    if (error) {
      throw new ValidationError(error.details[0].message, error.details[0].path[0] as string);
    }

    // Verify user exists and has DOCTOR role
    const user = await this.userService.getUserById(value.userId);
    if (user.role !== 'DOCTOR') {
      throw new ValidationError('User must have DOCTOR role to create doctor profile');
    }

    return await this.doctorRepository.createDoctorProfile(value);
  }

  async getDoctorProfile(userId: string): Promise<DoctorProfile> {
    // Validate UUID
    const { error } = uuidSchema.validate(userId);
    if (error) {
      throw new ValidationError('Invalid user ID format');
    }

    const profile = await this.doctorRepository.getDoctorProfile(userId);
    if (!profile) {
      throw new NotFoundError('Doctor profile', userId);
    }

    return profile;
  }

  async updateDoctorProfile(userId: string, profileData: UpdateDoctorProfileRequest): Promise<DoctorProfile> {
    // Validate UUID
    const { error: uuidError } = uuidSchema.validate(userId);
    if (uuidError) {
      throw new ValidationError('Invalid user ID format');
    }

    // Validate profile data
    const { error, value } = updateDoctorProfileSchema.validate(profileData);
    if (error) {
      throw new ValidationError(error.details[0].message, error.details[0].path[0] as string);
    }

    // Check if doctor profile exists
    await this.getDoctorProfile(userId);

    return await this.doctorRepository.updateDoctorProfile(userId, value);
  }

  async searchDoctors(query: DoctorSearchQuery): Promise<{ 
    doctors: DoctorProfile[]; 
    total: number; 
    pagination: any;
    filters: any;
  }> {
    // Validate search query
    const { error, value } = doctorSearchSchema.validate(query);
    if (error) {
      throw new ValidationError(error.details[0].message, error.details[0].path[0] as string);
    }

    const result = await this.doctorRepository.searchDoctors(value);

    const pagination = {
      page: value.page,
      limit: value.limit,
      total: result.total,
      totalPages: Math.ceil(result.total / value.limit)
    };

    const filters = {
      specializations: MEDICAL_SPECIALIZATIONS,
      appliedFilters: {
        specialization: value.specialization,
        minExperience: value.minExperience,
        maxConsultationFee: value.maxConsultationFee,
        languages: value.languages,
        rating: value.rating
      }
    };

    return {
      doctors: result.doctors,
      total: result.total,
      pagination,
      filters
    };
  }

  async getDoctorsBySpecialization(specialization: string): Promise<DoctorProfile[]> {
    if (!MEDICAL_SPECIALIZATIONS.includes(specialization as any)) {
      throw new ValidationError('Invalid specialization');
    }

    return await this.doctorRepository.getDoctorsBySpecialization(specialization);
  }

  async verifyDoctorLicense(
    userId: string, 
    verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED',
    notes?: string
  ): Promise<void> {
    // Validate input
    const { error: uuidError } = uuidSchema.validate(userId);
    if (uuidError) {
      throw new ValidationError('Invalid user ID format');
    }

    const { error } = licenseVerificationSchema.validate({
      licenseId: 'dummy', // We don't need the actual license ID for this validation
      verificationStatus,
      verificationNotes: notes
    });
    if (error) {
      throw new ValidationError(error.details[0].message);
    }

    // Check if doctor profile exists
    await this.getDoctorProfile(userId);

    await this.doctorRepository.updateDoctorVerificationStatus(userId, verificationStatus, notes);
  }

  async getDoctorStats(): Promise<{
    totalDoctors: number;
    verifiedDoctors: number;
    pendingVerification: number;
    rejectedDoctors: number;
    doctorsBySpecialization: { [key: string]: number };
    averageExperience: number;
    averageConsultationFee: number;
  }> {
    try {
      // Get basic stats
      const statsResult = await this.pool.query(`
        SELECT 
          COUNT(*) as total_doctors,
          COUNT(CASE WHEN verification_status = 'VERIFIED' THEN 1 END) as verified_doctors,
          COUNT(CASE WHEN verification_status = 'PENDING' THEN 1 END) as pending_verification,
          COUNT(CASE WHEN verification_status = 'REJECTED' THEN 1 END) as rejected_doctors,
          AVG(experience) as average_experience,
          AVG(consultation_fee) as average_consultation_fee
        FROM doctors
      `);

      // Get doctors by specialization
      const specializationResult = await this.pool.query(`
        SELECT specialization, COUNT(*) as count
        FROM doctors
        WHERE verification_status = 'VERIFIED'
        GROUP BY specialization
        ORDER BY count DESC
      `);

      const stats = statsResult.rows[0];
      const doctorsBySpecialization: { [key: string]: number } = {};
      
      specializationResult.rows.forEach(row => {
        doctorsBySpecialization[row.specialization] = parseInt(row.count);
      });

      return {
        totalDoctors: parseInt(stats.total_doctors),
        verifiedDoctors: parseInt(stats.verified_doctors),
        pendingVerification: parseInt(stats.pending_verification),
        rejectedDoctors: parseInt(stats.rejected_doctors),
        doctorsBySpecialization,
        averageExperience: parseFloat(stats.average_experience) || 0,
        averageConsultationFee: parseFloat(stats.average_consultation_fee) || 0
      };
    } catch (error) {
      throw new Error('Failed to get doctor statistics');
    }
  }

  async getTopRatedDoctors(limit: number = 10): Promise<DoctorProfile[]> {
    const result = await this.doctorRepository.searchDoctors({
      page: 1,
      limit,
      sortBy: 'rating',
      sortOrder: 'desc'
    });

    return result.doctors;
  }

  async getDoctorsRequiringVerification(): Promise<DoctorProfile[]> {
    try {
      const result = await this.pool.query(`
        SELECT d.*, dp.first_name, dp.last_name, dp.phone, dp.bio, dp.languages,
               dp.profile_picture, dp.available_hours, dp.rating, dp.total_consultations
        FROM doctors d
        LEFT JOIN doctor_profiles dp ON d.user_id = dp.user_id
        WHERE d.verification_status = 'PENDING'
        ORDER BY d.created_at ASC
      `);

      const doctors: DoctorProfile[] = [];

      for (const row of result.rows) {
        const [educationResult, certificationResult] = await Promise.all([
          this.pool.query(
            'SELECT * FROM doctor_education WHERE user_id = $1 ORDER BY year DESC',
            [row.user_id]
          ),
          this.pool.query(
            'SELECT * FROM doctor_certifications WHERE user_id = $1 ORDER BY issue_date DESC',
            [row.user_id]
          )
        ]);

        const education = educationResult.rows.map(edu => ({
          id: edu.id,
          degree: edu.degree,
          institution: edu.institution,
          year: edu.year,
          verified: edu.verified
        }));

        const certifications = certificationResult.rows.map(cert => ({
          id: cert.id,
          name: cert.name,
          issuingOrganization: cert.issuing_organization,
          issueDate: cert.issue_date,
          expiryDate: cert.expiry_date,
          verified: cert.verified,
          documentUrl: cert.document_url
        }));

        doctors.push({
          userId: row.user_id,
          specialization: row.specialization,
          licenseId: row.license_id,
          verificationStatus: row.verification_status,
          consultationFee: row.consultation_fee,
          experience: row.experience,
          firstName: row.first_name,
          lastName: row.last_name,
          phone: row.phone,
          profilePicture: row.profile_picture,
          bio: row.bio,
          education,
          certifications,
          languages: row.languages ? JSON.parse(row.languages) : [],
          availableHours: row.available_hours ? JSON.parse(row.available_hours) : [],
          rating: row.rating,
          totalConsultations: row.total_consultations
        });
      }

      return doctors;
    } catch (error) {
      throw new Error('Failed to get doctors requiring verification');
    }
  }

  async validateDoctorExists(userId: string): Promise<boolean> {
    try {
      await this.getDoctorProfile(userId);
      return true;
    } catch (error) {
      if (error instanceof NotFoundError) {
        return false;
      }
      throw error;
    }
  }

  async getAvailableSpecializations(): Promise<string[]> {
    return [...MEDICAL_SPECIALIZATIONS];
  }
}