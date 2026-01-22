import { ConsultationService } from '../services/consultation.service';
import { ConsultationRepository } from '../repositories/consultation.repository';
import { PrescriptionRepository } from '../repositories/prescription.repository';
import { CreateConsultationRequest, CompleteConsultationRequest } from '../types';
import { Consultation } from '@amrutam/types';

// Mock the repositories
jest.mock('../repositories/consultation.repository');
jest.mock('../repositories/prescription.repository');

describe('ConsultationService', () => {
  let consultationService: ConsultationService;
  let mockConsultationRepository: jest.Mocked<ConsultationRepository>;
  let mockPrescriptionRepository: jest.Mocked<PrescriptionRepository>;

  beforeEach(() => {
    mockConsultationRepository = new ConsultationRepository(null as any, null as any) as jest.Mocked<ConsultationRepository>;
    mockPrescriptionRepository = new PrescriptionRepository(null as any, null as any) as jest.Mocked<PrescriptionRepository>;
    
    consultationService = new ConsultationService(
      mockConsultationRepository,
      mockPrescriptionRepository
    );
  });

  describe('createConsultation', () => {
    it('should create a consultation successfully', async () => {
      // Arrange
      const request: CreateConsultationRequest = {
        patientId: 'patient-123',
        doctorId: 'doctor-456',
        slotId: 'slot-789',
        scheduledAt: new Date('2024-01-15T10:00:00Z'),
        notes: 'Initial consultation notes'
      };

      const expectedConsultation: Consultation = {
        id: 'consultation-123',
        patientId: request.patientId,
        doctorId: request.doctorId,
        slotId: request.slotId,
        status: 'SCHEDULED',
        scheduledAt: request.scheduledAt,
        notes: request.notes,
        createdAt: new Date()
      };

      mockConsultationRepository.create.mockResolvedValue(expectedConsultation);

      // Act
      const result = await consultationService.createConsultation(request);

      // Assert
      expect(result.consultation).toEqual(expectedConsultation);
      expect(result.message).toBe('Consultation created successfully');
      expect(mockConsultationRepository.create).toHaveBeenCalledWith(request);
    });

    it('should handle repository errors', async () => {
      // Arrange
      const request: CreateConsultationRequest = {
        patientId: 'patient-123',
        doctorId: 'doctor-456',
        slotId: 'slot-789',
        scheduledAt: new Date('2024-01-15T10:00:00Z')
      };

      mockConsultationRepository.create.mockRejectedValue(new Error('Database error'));

      // Act & Assert
      await expect(consultationService.createConsultation(request)).rejects.toThrow('Database error');
    });
  });

  describe('getConsultation', () => {
    it('should return consultation for authorized user', async () => {
      // Arrange
      const consultationId = 'consultation-123';
      const userId = 'doctor-456';
      const userRole = 'DOCTOR';

      const consultation: Consultation = {
        id: consultationId,
        patientId: 'patient-123',
        doctorId: userId,
        slotId: 'slot-789',
        status: 'SCHEDULED',
        scheduledAt: new Date(),
        createdAt: new Date()
      };

      mockConsultationRepository.findById.mockResolvedValue(consultation);
      mockPrescriptionRepository.findByConsultationId.mockResolvedValue([]);

      // Act
      const result = await consultationService.getConsultation(consultationId, userId, userRole);

      // Assert
      expect(result.consultation).toEqual(consultation);
      expect(result.prescriptions).toEqual([]);
      expect(mockConsultationRepository.findById).toHaveBeenCalledWith(consultationId);
      expect(mockPrescriptionRepository.findByConsultationId).toHaveBeenCalledWith(consultationId);
    });

    it('should throw error for non-existent consultation', async () => {
      // Arrange
      const consultationId = 'non-existent';
      const userId = 'doctor-456';
      const userRole = 'DOCTOR';

      mockConsultationRepository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(
        consultationService.getConsultation(consultationId, userId, userRole)
      ).rejects.toThrow('Consultation with id non-existent not found');
    });

    it('should throw error for unauthorized access', async () => {
      // Arrange
      const consultationId = 'consultation-123';
      const userId = 'unauthorized-user';
      const userRole = 'DOCTOR';

      const consultation: Consultation = {
        id: consultationId,
        patientId: 'patient-123',
        doctorId: 'different-doctor',
        slotId: 'slot-789',
        status: 'SCHEDULED',
        scheduledAt: new Date(),
        createdAt: new Date()
      };

      mockConsultationRepository.findById.mockResolvedValue(consultation);

      // Act & Assert
      await expect(
        consultationService.getConsultation(consultationId, userId, userRole)
      ).rejects.toThrow('User unauthorized-user is not authorized to access consultation');
    });
  });

  describe('completeConsultation', () => {
    it('should complete consultation with prescriptions', async () => {
      // Arrange
      const request: CompleteConsultationRequest = {
        consultationId: 'consultation-123',
        notes: 'Consultation completed successfully',
        prescriptions: [
          {
            consultationId: 'consultation-123',
            medication: 'Amoxicillin',
            dosage: '500mg',
            duration: '7 days',
            instructions: 'Take twice daily with food'
          }
        ]
      };

      const userId = 'doctor-456';
      const userRole = 'DOCTOR';

      const consultation: Consultation = {
        id: request.consultationId,
        patientId: 'patient-123',
        doctorId: userId,
        slotId: 'slot-789',
        status: 'IN_PROGRESS',
        scheduledAt: new Date(),
        createdAt: new Date()
      };

      const completedConsultation: Consultation = {
        ...consultation,
        status: 'COMPLETED',
        completedAt: new Date(),
        notes: request.notes
      };

      const prescriptions = [
        {
          id: 'prescription-123',
          consultationId: request.consultationId,
          medication: 'Amoxicillin',
          dosage: '500mg',
          duration: '7 days',
          instructions: 'Take twice daily with food',
          createdAt: new Date()
        }
      ];

      mockConsultationRepository.findById.mockResolvedValue(consultation);
      mockConsultationRepository.update.mockResolvedValue(completedConsultation);
      mockPrescriptionRepository.createMany.mockResolvedValue(prescriptions);

      // Act
      const result = await consultationService.completeConsultation(request, userId, userRole);

      // Assert
      expect(result.consultation.status).toBe('COMPLETED');
      expect(result.prescriptions).toHaveLength(1);
      expect(result.message).toBe('Consultation completed successfully');
      expect(mockConsultationRepository.update).toHaveBeenCalled();
      expect(mockPrescriptionRepository.createMany).toHaveBeenCalledWith(request.prescriptions);
    });

    it('should throw error for unauthorized completion', async () => {
      // Arrange
      const request: CompleteConsultationRequest = {
        consultationId: 'consultation-123',
        notes: 'Consultation completed'
      };

      const userId = 'unauthorized-user';
      const userRole = 'PATIENT'; // Patients cannot complete consultations

      const consultation: Consultation = {
        id: request.consultationId,
        patientId: 'patient-123',
        doctorId: 'different-doctor',
        slotId: 'slot-789',
        status: 'IN_PROGRESS',
        scheduledAt: new Date(),
        createdAt: new Date()
      };

      mockConsultationRepository.findById.mockResolvedValue(consultation);

      // Act & Assert
      await expect(
        consultationService.completeConsultation(request, userId, userRole)
      ).rejects.toThrow('User unauthorized-user is not authorized to access consultation completion');
    });

    it('should throw error for already completed consultation', async () => {
      // Arrange
      const request: CompleteConsultationRequest = {
        consultationId: 'consultation-123',
        notes: 'Consultation completed'
      };

      const userId = 'doctor-456';
      const userRole = 'DOCTOR';

      const consultation: Consultation = {
        id: request.consultationId,
        patientId: 'patient-123',
        doctorId: userId,
        slotId: 'slot-789',
        status: 'COMPLETED', // Already completed
        scheduledAt: new Date(),
        completedAt: new Date(),
        createdAt: new Date()
      };

      mockConsultationRepository.findById.mockResolvedValue(consultation);

      // Act & Assert
      await expect(
        consultationService.completeConsultation(request, userId, userRole)
      ).rejects.toThrow('Consultation status is COMPLETED, but IN_PROGRESS or SCHEDULED is required for this operation');
    });
  });
});