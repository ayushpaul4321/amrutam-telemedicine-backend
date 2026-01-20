import { Pool } from 'pg';
import { DoctorService } from '../services/doctor.service';
import { ValidationError, NotFoundError, ConflictError } from '@amrutam/utils';
import { CreateDoctorProfileRequest, UpdateDoctorProfileRequest } from '../types';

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

describe('DoctorService', () => {
  let doctorService: DoctorService;

  beforeEach(() => {
    doctorService = new DoctorService(mockPool);
    jest.clearAllMocks();
    (mockPool.connect as jest.Mock).mockResolvedValue(mockClient);
  });

  describe('createDoctorProfile', () => {
    it('should create a doctor profile successfully', async () => {
      const doctorData: CreateDoctorProfileRequest = {
        userId: '123e4567-e89b-12d3-a456-426614174000',
        firstName: 'Dr. John',
        lastName: 'Smith',
        phone: '+1234567890',
        specialization: 'Cardiology',
        licenseId: 'LIC123456',
        consultationFee: 500,
        experience: 10,
        bio: 'Experienced cardiologist',
        education: [
          {
            degree: 'MBBS',
            institution: 'Medical College',
            year: 2010
          }
        ],
        certifications: [
          {
            name: 'Board Certification',
            issuingOrganization: 'Medical Board',
            issueDate: new Date('2015-01-01')
          }
        ],
        languages: ['English', 'Hindi']
      };

      const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'doctor@example.com',
        role: 'DOCTOR',
        mfaEnabled: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockDoctorProfile = {
        userId: '123e4567-e89b-12d3-a456-426614174000',
        specialization: 'Cardiology',
        licenseId: 'LIC123456',
        verificationStatus: 'PENDING',
        consultationFee: 500,
        experience: 10,
        firstName: 'Dr. John',
        lastName: 'Smith',
        phone: '+1234567890',
        bio: 'Experienced cardiologist',
        education: [],
        certifications: [],
        languages: ['English', 'Hindi']
      };

      // Mock UserService.getUserById
      (mockPool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });

      // Mock database transaction
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [] }) // Check existing doctor
        .mockResolvedValueOnce({ rows: [] }) // Check existing license
        .mockResolvedValueOnce(undefined) // Insert doctor
        .mockResolvedValueOnce(undefined) // Insert doctor profile
        .mockResolvedValueOnce(undefined) // Insert education
        .mockResolvedValueOnce(undefined) // Insert certification
        .mockResolvedValueOnce(undefined); // COMMIT

      // Mock getDoctorProfile
      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockDoctorProfile] }) // Get doctor profile
        .mockResolvedValueOnce({ rows: [] }) // Get education
        .mockResolvedValueOnce({ rows: [] }); // Get certifications

      const result = await doctorService.createDoctorProfile(doctorData);

      expect(result.userId).toBe('123e4567-e89b-12d3-a456-426614174000');
      expect(result.specialization).toBe('Cardiology');
      expect(result.verificationStatus).toBe('PENDING');
    });

    it('should throw ValidationError for invalid specialization', async () => {
      const doctorData: CreateDoctorProfileRequest = {
        userId: '123e4567-e89b-12d3-a456-426614174000',
        firstName: 'Dr. John',
        lastName: 'Smith',
        phone: '+1234567890',
        specialization: 'Invalid Specialization' as any,
        licenseId: 'LIC123456',
        consultationFee: 500,
        experience: 10,
        education: [],
        certifications: [],
        languages: ['English']
      };

      await expect(doctorService.createDoctorProfile(doctorData)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError when user is not a doctor', async () => {
      const doctorData: CreateDoctorProfileRequest = {
        userId: '123e4567-e89b-12d3-a456-426614174000',
        firstName: 'John',
        lastName: 'Smith',
        phone: '+1234567890',
        specialization: 'Cardiology',
        licenseId: 'LIC123456',
        consultationFee: 500,
        experience: 10,
        education: [],
        certifications: [],
        languages: ['English']
      };

      const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'patient@example.com',
        role: 'PATIENT',
        mfaEnabled: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      (mockPool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });

      await expect(doctorService.createDoctorProfile(doctorData)).rejects.toThrow(ValidationError);
    });
  });

  describe('getDoctorProfile', () => {
    it('should return doctor profile when found', async () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      const mockDoctorRow = {
        user_id: userId,
        specialization: 'Cardiology',
        license_id: 'LIC123456',
        verification_status: 'VERIFIED',
        consultation_fee: 500,
        experience: 10,
        first_name: 'Dr. John',
        last_name: 'Smith',
        phone: '+1234567890',
        bio: 'Experienced cardiologist',
        languages: '["English", "Hindi"]',
        rating: 4.5,
        total_consultations: 100
      };

      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockDoctorRow] }) // Get doctor profile
        .mockResolvedValueOnce({ rows: [] }) // Get education
        .mockResolvedValueOnce({ rows: [] }); // Get certifications

      const result = await doctorService.getDoctorProfile(userId);

      expect(result.userId).toBe(userId);
      expect(result.specialization).toBe('Cardiology');
      expect(result.verificationStatus).toBe('VERIFIED');
      expect(result.languages).toEqual(['English', 'Hindi']);
    });

    it('should throw NotFoundError when doctor not found', async () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      (mockPool.query as jest.Mock).mockResolvedValue({ rows: [] });

      await expect(doctorService.getDoctorProfile(userId)).rejects.toThrow(NotFoundError);
    });
  });

  describe('searchDoctors', () => {
    it('should search doctors with default parameters', async () => {
      const mockDoctors = [
        {
          user_id: 'user-1',
          specialization: 'Cardiology',
          license_id: 'LIC123',
          verification_status: 'VERIFIED',
          consultation_fee: 500,
          experience: 10,
          first_name: 'Dr. John',
          last_name: 'Smith',
          languages: '["English"]'
        }
      ];

      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: 1 }] }) // Count query
        .mockResolvedValueOnce({ rows: mockDoctors }) // Data query
        .mockResolvedValueOnce({ rows: [] }) // Education for doctor 1
        .mockResolvedValueOnce({ rows: [] }); // Certifications for doctor 1

      const result = await doctorService.searchDoctors({});

      expect(result.doctors).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(20);
      expect(result.filters.specializations).toBeDefined();
    });

    it('should search doctors with filters', async () => {
      const query = {
        specialization: 'Cardiology',
        minExperience: 5,
        maxConsultationFee: 1000,
        rating: 4.0,
        page: 1,
        limit: 10
      };

      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: 3 }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await doctorService.searchDoctors(query);

      expect(result.total).toBe(3);
      expect(result.filters.appliedFilters.specialization).toBe('Cardiology');
      expect(result.filters.appliedFilters.minExperience).toBe(5);
    });
  });

  describe('verifyDoctorLicense', () => {
    it('should verify doctor license successfully', async () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';
      const mockDoctorRow = {
        user_id: userId,
        specialization: 'Cardiology',
        license_id: 'LIC123456',
        verification_status: 'PENDING',
        consultation_fee: 500,
        experience: 10
      };

      // Mock getDoctorProfile
      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockDoctorRow] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] }); // Update verification status

      await doctorService.verifyDoctorLicense(userId, 'VERIFIED', 'License verified successfully');

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE doctors'),
        expect.arrayContaining(['VERIFIED', 'License verified successfully'])
      );
    });

    it('should throw ValidationError for invalid verification status', async () => {
      const userId = '123e4567-e89b-12d3-a456-426614174000';

      await expect(
        doctorService.verifyDoctorLicense(userId, 'INVALID' as any)
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('getDoctorStats', () => {
    it('should return doctor statistics', async () => {
      const mockStats = {
        total_doctors: 50,
        verified_doctors: 40,
        pending_verification: 8,
        rejected_doctors: 2,
        average_experience: 8.5,
        average_consultation_fee: 750.00
      };

      const mockSpecializationStats = [
        { specialization: 'Cardiology', count: 15 },
        { specialization: 'Dermatology', count: 10 }
      ];

      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockStats] })
        .mockResolvedValueOnce({ rows: mockSpecializationStats });

      const result = await doctorService.getDoctorStats();

      expect(result).toEqual({
        totalDoctors: 50,
        verifiedDoctors: 40,
        pendingVerification: 8,
        rejectedDoctors: 2,
        doctorsBySpecialization: {
          'Cardiology': 15,
          'Dermatology': 10
        },
        averageExperience: 8.5,
        averageConsultationFee: 750.00
      });
    });
  });

  describe('getAvailableSpecializations', () => {
    it('should return list of available specializations', async () => {
      const result = await doctorService.getAvailableSpecializations();

      expect(Array.isArray(result)).toBe(true);
      expect(result).toContain('Cardiology');
      expect(result).toContain('Dermatology');
      expect(result.length).toBeGreaterThan(0);
    });
  });
});