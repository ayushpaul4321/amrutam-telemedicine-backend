import { Consultation, Prescription, PaginatedResponse } from '@amrutam/types';
import { EventBusService } from '@amrutam/utils';
import { 
  CreateConsultationRequest, 
  UpdateConsultationRequest,
  CompleteConsultationRequest,
  ConsultationQueryRequest,
  ConsultationResponse,
  ConsultationNotFoundError,
  ConsultationStatusError,
  UnauthorizedAccessError,
  BillingEventData,
  BillingEventError
} from '../types';
import { ConsultationRepository } from '../repositories/consultation.repository';
import { PrescriptionRepository } from '../repositories/prescription.repository';
import winston from 'winston';

export class ConsultationService {
  constructor(
    private consultationRepository: ConsultationRepository,
    private prescriptionRepository: PrescriptionRepository,
    private eventBusService?: EventBusService,
    private logger?: winston.Logger
  ) {}

  /**
   * Create a new consultation
   */
  async createConsultation(request: CreateConsultationRequest): Promise<ConsultationResponse> {
    try {
      this.logger?.info('Creating consultation', { 
        patientId: request.patientId, 
        doctorId: request.doctorId,
        slotId: request.slotId,
        sessionId: request.sessionId 
      });

      const consultation = await this.consultationRepository.create(request);

      // Publish consultation created event
      if (this.eventBusService) {
        await this.eventBusService.publishConsultationEvent('created', consultation.id, {
          consultationId: consultation.id,
          patientId: consultation.patientId,
          doctorId: consultation.doctorId,
          slotId: consultation.slotId,
          scheduledAt: consultation.scheduledAt,
          sessionId: request.sessionId,
          timestamp: new Date().toISOString()
        });
      }

      this.logger?.info('Consultation created successfully', { 
        consultationId: consultation.id,
        sessionId: request.sessionId 
      });

      return {
        consultation,
        message: 'Consultation created successfully'
      };
    } catch (error) {
      this.logger?.error('Failed to create consultation', { 
        error: error,
        patientId: request.patientId,
        doctorId: request.doctorId,
        sessionId: request.sessionId 
      });
      throw error;
    }
  }

  /**
   * Get consultation by ID with authorization check
   */
  async getConsultation(consultationId: string, userId: string, userRole: string): Promise<ConsultationResponse> {
    try {
      const consultation = await this.consultationRepository.findById(consultationId);
      
      if (!consultation) {
        throw new ConsultationNotFoundError(consultationId);
      }

      // Authorization check
      if (!this.canAccessConsultation(consultation, userId, userRole)) {
        throw new UnauthorizedAccessError('consultation', userId);
      }

      // Get associated prescriptions
      const prescriptions = await this.prescriptionRepository.findByConsultationId(consultationId);

      return {
        consultation,
        prescriptions,
        message: 'Consultation retrieved successfully'
      };
    } catch (error) {
      this.logger?.error('Failed to get consultation', { 
        error: error,
        consultationId,
        userId 
      });
      throw error;
    }
  }

  /**
   * Update consultation status
   */
  async updateConsultation(
    consultationId: string, 
    request: UpdateConsultationRequest, 
    userId: string,
    userRole: string
  ): Promise<ConsultationResponse> {
    try {
      const currentConsultation = await this.consultationRepository.findById(consultationId);
      
      if (!currentConsultation) {
        throw new ConsultationNotFoundError(consultationId);
      }

      // Authorization check
      if (!this.canModifyConsultation(currentConsultation, userId, userRole)) {
        throw new UnauthorizedAccessError('consultation', userId);
      }

      // Validate status transition
      if (request.status) {
        this.validateStatusTransition(currentConsultation.status, request.status);
      }

      // Set completion time if status is being set to COMPLETED
      if (request.status === 'COMPLETED' && !request.completedAt) {
        request.completedAt = new Date();
      }

      const updatedConsultation = await this.consultationRepository.update(
        consultationId, 
        request, 
        userId
      );

      // Publish consultation updated event
      if (this.eventBusService) {
        await this.eventBusService.publishConsultationEvent('updated', updatedConsultation.id, {
          consultationId: updatedConsultation.id,
          patientId: updatedConsultation.patientId,
          doctorId: updatedConsultation.doctorId,
          oldStatus: currentConsultation.status,
          newStatus: updatedConsultation.status,
          updatedBy: userId,
          sessionId: request.sessionId,
          timestamp: new Date().toISOString()
        });
      }

      // If consultation is completed, trigger billing event
      if (updatedConsultation.status === 'COMPLETED' && currentConsultation.status !== 'COMPLETED') {
        await this.triggerBillingEvent(updatedConsultation, request.sessionId);
      }

      this.logger?.info('Consultation updated successfully', { 
        consultationId,
        oldStatus: currentConsultation.status,
        newStatus: updatedConsultation.status,
        updatedBy: userId,
        sessionId: request.sessionId 
      });

      return {
        consultation: updatedConsultation,
        message: 'Consultation updated successfully'
      };
    } catch (error) {
      this.logger?.error('Failed to update consultation', { 
        error: error,
        consultationId,
        userId,
        sessionId: request.sessionId 
      });
      throw error;
    }
  }

  /**
   * Complete consultation with prescriptions
   */
  async completeConsultation(
    request: CompleteConsultationRequest,
    userId: string,
    userRole: string
  ): Promise<ConsultationResponse> {
    try {
      const consultation = await this.consultationRepository.findById(request.consultationId);
      
      if (!consultation) {
        throw new ConsultationNotFoundError(request.consultationId);
      }

      // Authorization check - only doctors can complete consultations
      if (userRole !== 'DOCTOR' || consultation.doctorId !== userId) {
        throw new UnauthorizedAccessError('consultation completion', userId);
      }

      // Validate current status
      if (consultation.status === 'COMPLETED') {
        throw new ConsultationStatusError(consultation.status, 'IN_PROGRESS or SCHEDULED');
      }

      if (consultation.status === 'CANCELLED') {
        throw new ConsultationStatusError(consultation.status, 'IN_PROGRESS or SCHEDULED');
      }

      // Update consultation to completed
      const updateRequest: UpdateConsultationRequest = {
        status: 'COMPLETED',
        completedAt: new Date(),
        notes: request.notes,
        sessionId: request.sessionId,
        ipAddress: request.ipAddress,
        userAgent: request.userAgent
      };

      const updatedConsultation = await this.consultationRepository.update(
        request.consultationId,
        updateRequest,
        userId
      );

      // Create prescriptions if provided
      let prescriptions: Prescription[] = [];
      if (request.prescriptions && request.prescriptions.length > 0) {
        prescriptions = await this.prescriptionRepository.createMany(request.prescriptions);
        
        // Publish prescription created events
        if (this.eventBusService) {
          for (const prescription of prescriptions) {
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
        }
      }

      // Publish consultation completed event
      if (this.eventBusService) {
        await this.eventBusService.publishConsultationEvent('completed', updatedConsultation.id, {
          consultationId: updatedConsultation.id,
          patientId: updatedConsultation.patientId,
          doctorId: updatedConsultation.doctorId,
          completedAt: updatedConsultation.completedAt,
          prescriptionCount: prescriptions.length,
          completedBy: userId,
          sessionId: request.sessionId,
          timestamp: new Date().toISOString()
        });
      }

      // Trigger billing event
      await this.triggerBillingEvent(updatedConsultation, request.sessionId);

      this.logger?.info('Consultation completed successfully', { 
        consultationId: request.consultationId,
        prescriptionCount: prescriptions.length,
        completedBy: userId,
        sessionId: request.sessionId 
      });

      return {
        consultation: updatedConsultation,
        prescriptions,
        message: 'Consultation completed successfully'
      };
    } catch (error) {
      this.logger?.error('Failed to complete consultation', { 
        error: error,
        consultationId: request.consultationId,
        userId,
        sessionId: request.sessionId 
      });
      throw error;
    }
  }

  /**
   * Find consultations with query parameters
   */
  async findConsultations(
    query: ConsultationQueryRequest,
    userId: string,
    userRole: string
  ): Promise<PaginatedResponse<Consultation>> {
    try {
      // Apply authorization filters based on user role
      const authorizedQuery = this.applyAuthorizationFilters(query, userId, userRole);

      return await this.consultationRepository.findMany(authorizedQuery);
    } catch (error) {
      this.logger?.error('Failed to find consultations', { 
        error: error,
        query,
        userId 
      });
      throw error;
    }
  }

  /**
   * Cancel consultation
   */
  async cancelConsultation(
    consultationId: string,
    reason: string,
    userId: string,
    userRole: string,
    sessionId?: string
  ): Promise<ConsultationResponse> {
    try {
      const consultation = await this.consultationRepository.findById(consultationId);
      
      if (!consultation) {
        throw new ConsultationNotFoundError(consultationId);
      }

      // Authorization check
      if (!this.canModifyConsultation(consultation, userId, userRole)) {
        throw new UnauthorizedAccessError('consultation cancellation', userId);
      }

      // Validate current status
      if (consultation.status === 'COMPLETED') {
        throw new ConsultationStatusError(consultation.status, 'SCHEDULED or IN_PROGRESS');
      }

      if (consultation.status === 'CANCELLED') {
        throw new ConsultationStatusError(consultation.status, 'SCHEDULED or IN_PROGRESS');
      }

      const updateRequest: UpdateConsultationRequest = {
        status: 'CANCELLED',
        notes: reason,
        sessionId,
      };

      const updatedConsultation = await this.consultationRepository.update(
        consultationId,
        updateRequest,
        userId
      );

      // Publish consultation cancelled event
      if (this.eventBusService) {
        await this.eventBusService.publishConsultationEvent('cancelled', updatedConsultation.id, {
          consultationId: updatedConsultation.id,
          patientId: updatedConsultation.patientId,
          doctorId: updatedConsultation.doctorId,
          reason,
          cancelledBy: userId,
          sessionId,
          timestamp: new Date().toISOString()
        });
      }

      this.logger?.info('Consultation cancelled successfully', { 
        consultationId,
        reason,
        cancelledBy: userId,
        sessionId 
      });

      return {
        consultation: updatedConsultation,
        message: 'Consultation cancelled successfully'
      };
    } catch (error) {
      this.logger?.error('Failed to cancel consultation', { 
        error: error,
        consultationId,
        userId,
        sessionId 
      });
      throw error;
    }
  }

  /**
   * Process pending billing events
   */
  async processPendingBillingEvents(): Promise<void> {
    try {
      const consultations = await this.consultationRepository.findConsultationsNeedingBillingEvents();
      
      for (const consultation of consultations) {
        try {
          await this.triggerBillingEvent(consultation);
          await this.consultationRepository.markBillingEventSent(consultation.id);
        } catch (error) {
          this.logger?.error('Failed to process billing event', {
            consultationId: consultation.id,
            error: error
          });
        }
      }

      this.logger?.info('Processed pending billing events', { 
        processedCount: consultations.length 
      });
    } catch (error) {
      this.logger?.error('Failed to process pending billing events', { error: error });
      throw error;
    }
  }

  /**
   * Check if user can access consultation
   */
  private canAccessConsultation(consultation: Consultation, userId: string, userRole: string): boolean {
    // Admins can access all consultations
    if (userRole === 'ADMIN') {
      return true;
    }

    // Patients can access their own consultations
    if (userRole === 'PATIENT' && consultation.patientId === userId) {
      return true;
    }

    // Doctors can access consultations they are assigned to
    if (userRole === 'DOCTOR' && consultation.doctorId === userId) {
      return true;
    }

    return false;
  }

  /**
   * Check if user can modify consultation
   */
  private canModifyConsultation(consultation: Consultation, userId: string, userRole: string): boolean {
    // Admins can modify all consultations
    if (userRole === 'ADMIN') {
      return true;
    }

    // Doctors can modify consultations they are assigned to
    if (userRole === 'DOCTOR' && consultation.doctorId === userId) {
      return true;
    }

    // Patients can cancel their own consultations
    if (userRole === 'PATIENT' && consultation.patientId === userId) {
      return true;
    }

    return false;
  }

  /**
   * Validate status transition
   */
  private validateStatusTransition(currentStatus: string, newStatus: string): void {
    const validTransitions: Record<string, string[]> = {
      'SCHEDULED': ['IN_PROGRESS', 'CANCELLED'],
      'IN_PROGRESS': ['COMPLETED', 'CANCELLED'],
      'COMPLETED': [], // No transitions allowed from completed
      'CANCELLED': [] // No transitions allowed from cancelled
    };

    const allowedTransitions = validTransitions[currentStatus] || [];
    
    if (!allowedTransitions.includes(newStatus)) {
      throw new ConsultationStatusError(
        currentStatus, 
        allowedTransitions.join(' or ')
      );
    }
  }

  /**
   * Apply authorization filters to query
   */
  private applyAuthorizationFilters(
    query: ConsultationQueryRequest, 
    userId: string, 
    userRole: string
  ): ConsultationQueryRequest {
    const authorizedQuery = { ...query };

    // Admins can see all consultations
    if (userRole === 'ADMIN') {
      return authorizedQuery;
    }

    // Patients can only see their own consultations
    if (userRole === 'PATIENT') {
      authorizedQuery.patientId = userId;
      return authorizedQuery;
    }

    // Doctors can only see consultations they are assigned to
    if (userRole === 'DOCTOR') {
      authorizedQuery.doctorId = userId;
      return authorizedQuery;
    }

    return authorizedQuery;
  }

  /**
   * Trigger billing event for completed consultation
   */
  private async triggerBillingEvent(consultation: Consultation, sessionId?: string): Promise<void> {
    if (!this.eventBusService) {
      this.logger?.warn('Event bus not configured, skipping billing event', {
        consultationId: consultation.id
      });
      return;
    }

    try {
      // TODO: Get consultation fee from doctor profile
      // For now, using a default fee
      const billingData: BillingEventData = {
        consultationId: consultation.id,
        patientId: consultation.patientId,
        doctorId: consultation.doctorId,
        amount: 100.00, // Default consultation fee
        currency: 'USD',
        completedAt: consultation.completedAt || new Date(),
        sessionId
      };

      await this.eventBusService.publishBillingEvent('consultation_completed', consultation.id, billingData);

      this.logger?.info('Billing event triggered', {
        consultationId: consultation.id,
        amount: billingData.amount,
        sessionId
      });
    } catch (error) {
      this.logger?.error('Failed to trigger billing event', {
        consultationId: consultation.id,
        error: error,
        sessionId
      });
      throw new BillingEventError(`Failed to trigger billing event: ${error}`);
    }
  }
}