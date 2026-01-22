import { Prescription, PaginatedResponse } from '@amrutam/types';
import { EventBusService } from '@amrutam/utils';
import { 
  CreatePrescriptionRequest, 
  UpdatePrescriptionRequest,
  PrescriptionQueryRequest,
  PrescriptionNotFoundError,
  UnauthorizedAccessError
} from '../types';
import { PrescriptionRepository } from '../repositories/prescription.repository';
import { ConsultationRepository } from '../repositories/consultation.repository';
import winston from 'winston';

export class PrescriptionService {
  constructor(
    private prescriptionRepository: PrescriptionRepository,
    private consultationRepository: ConsultationRepository,
    private eventBusService?: EventBusService,
    private logger?: winston.Logger
  ) {}

  /**
   * Create a new prescription
   */
  async createPrescription(
    request: CreatePrescriptionRequest,
    userId: string,
    userRole: string
  ): Promise<Prescription> {
    try {
      // Get consultation to verify authorization
      const consultation = await this.consultationRepository.findById(request.consultationId);
      
      if (!consultation) {
        throw new Error(`Consultation ${request.consultationId} not found`);
      }

      // Only doctors can create prescriptions for their consultations
      if (userRole !== 'DOCTOR' || consultation.doctorId !== userId) {
        throw new UnauthorizedAccessError('prescription creation', userId);
      }

      this.logger?.info('Creating prescription', { 
        consultationId: request.consultationId,
        medication: request.medication,
        doctorId: userId,
        sessionId: request.sessionId 
      });

      const prescription = await this.prescriptionRepository.create(request);

      // Publish prescription created event
      if (this.eventBusService) {
        await this.eventBusService.publishPrescriptionEvent('created', prescription.id, {
          prescriptionId: prescription.id,
          consultationId: prescription.consultationId,
          patientId: consultation.patientId,
          doctorId: consultation.doctorId,
          medication: prescription.medication,
          createdBy: userId,
          sessionId: request.sessionId,
          timestamp: new Date().toISOString()
        });
      }

      this.logger?.info('Prescription created successfully', { 
        prescriptionId: prescription.id,
        consultationId: request.consultationId,
        doctorId: userId,
        sessionId: request.sessionId 
      });

      return prescription;
    } catch (error) {
      this.logger?.error('Failed to create prescription', { 
        error: error,
        consultationId: request.consultationId,
        medication: request.medication,
        userId,
        sessionId: request.sessionId 
      });
      throw error;
    }
  }

  /**
   * Get prescription by ID with authorization check
   */
  async getPrescription(prescriptionId: string, userId: string, userRole: string): Promise<Prescription> {
    try {
      const prescription = await this.prescriptionRepository.findById(prescriptionId);
      
      if (!prescription) {
        throw new PrescriptionNotFoundError(prescriptionId);
      }

      // Get consultation to check authorization
      const consultation = await this.consultationRepository.findById(prescription.consultationId);
      
      if (!consultation) {
        throw new Error(`Consultation ${prescription.consultationId} not found`);
      }

      // Authorization check
      if (!this.canAccessPrescription(consultation, userId, userRole)) {
        throw new UnauthorizedAccessError('prescription', userId);
      }

      return prescription;
    } catch (error) {
      this.logger?.error('Failed to get prescription', { 
        error: error,
        prescriptionId,
        userId 
      });
      throw error;
    }
  }

  /**
   * Update prescription
   */
  async updatePrescription(
    prescriptionId: string,
    request: UpdatePrescriptionRequest,
    userId: string,
    userRole: string
  ): Promise<Prescription> {
    try {
      const currentPrescription = await this.prescriptionRepository.findById(prescriptionId);
      
      if (!currentPrescription) {
        throw new PrescriptionNotFoundError(prescriptionId);
      }

      // Get consultation to check authorization
      const consultation = await this.consultationRepository.findById(currentPrescription.consultationId);
      
      if (!consultation) {
        throw new Error(`Consultation ${currentPrescription.consultationId} not found`);
      }

      // Only doctors can update prescriptions for their consultations
      if (userRole !== 'DOCTOR' || consultation.doctorId !== userId) {
        throw new UnauthorizedAccessError('prescription update', userId);
      }

      this.logger?.info('Updating prescription', { 
        prescriptionId,
        consultationId: consultation.id,
        doctorId: userId,
        sessionId: request.sessionId 
      });

      const updatedPrescription = await this.prescriptionRepository.update(prescriptionId, request);

      // Publish prescription updated event
      if (this.eventBusService) {
        await this.eventBusService.publishPrescriptionEvent('updated', updatedPrescription.id, {
          prescriptionId: updatedPrescription.id,
          consultationId: updatedPrescription.consultationId,
          patientId: consultation.patientId,
          doctorId: consultation.doctorId,
          medication: updatedPrescription.medication,
          updatedBy: userId,
          sessionId: request.sessionId,
          timestamp: new Date().toISOString()
        });
      }

      this.logger?.info('Prescription updated successfully', { 
        prescriptionId,
        consultationId: consultation.id,
        doctorId: userId,
        sessionId: request.sessionId 
      });

      return updatedPrescription;
    } catch (error) {
      this.logger?.error('Failed to update prescription', { 
        error: error,
        prescriptionId,
        userId,
        sessionId: request.sessionId 
      });
      throw error;
    }
  }

  /**
   * Find prescriptions with query parameters
   */
  async findPrescriptions(
    query: PrescriptionQueryRequest,
    userId: string,
    userRole: string
  ): Promise<PaginatedResponse<Prescription>> {
    try {
      // Apply authorization filters based on user role
      const authorizedQuery = this.applyAuthorizationFilters(query, userId, userRole);

      return await this.prescriptionRepository.findMany(authorizedQuery);
    } catch (error) {
      this.logger?.error('Failed to find prescriptions', { 
        error: error,
        query,
        userId 
      });
      throw error;
    }
  }

  /**
   * Get prescriptions for a consultation
   */
  async getPrescriptionsByConsultation(
    consultationId: string,
    userId: string,
    userRole: string
  ): Promise<Prescription[]> {
    try {
      // Get consultation to check authorization
      const consultation = await this.consultationRepository.findById(consultationId);
      
      if (!consultation) {
        throw new Error(`Consultation ${consultationId} not found`);
      }

      // Authorization check
      if (!this.canAccessPrescription(consultation, userId, userRole)) {
        throw new UnauthorizedAccessError('consultation prescriptions', userId);
      }

      return await this.prescriptionRepository.findByConsultationId(consultationId);
    } catch (error) {
      this.logger?.error('Failed to get prescriptions by consultation', { 
        error: error,
        consultationId,
        userId 
      });
      throw error;
    }
  }

  /**
   * Delete prescription
   */
  async deletePrescription(
    prescriptionId: string,
    userId: string,
    userRole: string,
    sessionId?: string
  ): Promise<void> {
    try {
      const prescription = await this.prescriptionRepository.findById(prescriptionId);
      
      if (!prescription) {
        throw new PrescriptionNotFoundError(prescriptionId);
      }

      // Get consultation to check authorization
      const consultation = await this.consultationRepository.findById(prescription.consultationId);
      
      if (!consultation) {
        throw new Error(`Consultation ${prescription.consultationId} not found`);
      }

      // Only doctors can delete prescriptions for their consultations
      if (userRole !== 'DOCTOR' || consultation.doctorId !== userId) {
        throw new UnauthorizedAccessError('prescription deletion', userId);
      }

      this.logger?.info('Deleting prescription', { 
        prescriptionId,
        consultationId: consultation.id,
        doctorId: userId,
        sessionId 
      });

      await this.prescriptionRepository.delete(prescriptionId);

      // Publish prescription deleted event
      if (this.eventBusService) {
        await this.eventBusService.publishPrescriptionEvent('deleted', prescription.id, {
          prescriptionId: prescription.id,
          consultationId: prescription.consultationId,
          patientId: consultation.patientId,
          doctorId: consultation.doctorId,
          medication: prescription.medication,
          deletedBy: userId,
          sessionId,
          timestamp: new Date().toISOString()
        });
      }

      this.logger?.info('Prescription deleted successfully', { 
        prescriptionId,
        consultationId: consultation.id,
        doctorId: userId,
        sessionId 
      });
    } catch (error) {
      this.logger?.error('Failed to delete prescription', { 
        error: error,
        prescriptionId,
        userId,
        sessionId 
      });
      throw error;
    }
  }

  /**
   * Check if user can access prescription
   */
  private canAccessPrescription(consultation: any, userId: string, userRole: string): boolean {
    // Admins can access all prescriptions
    if (userRole === 'ADMIN') {
      return true;
    }

    // Patients can access prescriptions for their own consultations
    if (userRole === 'PATIENT' && consultation.patientId === userId) {
      return true;
    }

    // Doctors can access prescriptions for consultations they are assigned to
    if (userRole === 'DOCTOR' && consultation.doctorId === userId) {
      return true;
    }

    return false;
  }

  /**
   * Apply authorization filters to query
   */
  private applyAuthorizationFilters(
    query: PrescriptionQueryRequest, 
    userId: string, 
    userRole: string
  ): PrescriptionQueryRequest {
    const authorizedQuery = { ...query };

    // Admins can see all prescriptions
    if (userRole === 'ADMIN') {
      return authorizedQuery;
    }

    // Patients can only see prescriptions for their own consultations
    if (userRole === 'PATIENT') {
      authorizedQuery.patientId = userId;
      return authorizedQuery;
    }

    // Doctors can only see prescriptions for consultations they are assigned to
    if (userRole === 'DOCTOR') {
      authorizedQuery.doctorId = userId;
      return authorizedQuery;
    }

    return authorizedQuery;
  }
}