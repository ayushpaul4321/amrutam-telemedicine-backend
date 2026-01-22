import { Request, Response } from 'express';
import { PrescriptionService } from '../services/prescription.service';
import { 
  validateCreatePrescription,
  validateUpdatePrescription,
  validatePrescriptionQuery,
  validatePrescriptionId,
  validateConsultationId,
  validateUserId
} from '../validation';
import { ApiResponse } from '@amrutam/types';

export class PrescriptionController {
  constructor(private prescriptionService: PrescriptionService) {}

  /**
   * Create a new prescription
   */
  createPrescription = async (req: Request, res: Response): Promise<void> => {
    try {
      const validatedData = validateCreatePrescription(req.body);
      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      // Add request context
      validatedData.sessionId = req.headers['x-correlation-id'] as string;
      validatedData.ipAddress = req.ip;
      validatedData.userAgent = req.get('User-Agent');

      const result = await this.prescriptionService.createPrescription(
        validatedData,
        userId,
        userRole
      );

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.status(201).json(response);
    } catch (error) {
      this.handleError(res, error, 'Failed to create prescription');
    }
  };

  /**
   * Get prescription by ID
   */
  getPrescription = async (req: Request, res: Response): Promise<void> => {
    try {
      const prescriptionId = validatePrescriptionId(req.params);
      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      const result = await this.prescriptionService.getPrescription(
        prescriptionId,
        userId,
        userRole
      );

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.json(response);
    } catch (error) {
      this.handleError(res, error, 'Failed to get prescription');
    }
  };

  /**
   * Update prescription
   */
  updatePrescription = async (req: Request, res: Response): Promise<void> => {
    try {
      const prescriptionId = validatePrescriptionId(req.params);
      const validatedData = validateUpdatePrescription(req.body);
      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      // Add request context
      validatedData.sessionId = req.headers['x-correlation-id'] as string;
      validatedData.ipAddress = req.ip;
      validatedData.userAgent = req.get('User-Agent');

      const result = await this.prescriptionService.updatePrescription(
        prescriptionId,
        validatedData,
        userId,
        userRole
      );

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.json(response);
    } catch (error) {
      this.handleError(res, error, 'Failed to update prescription');
    }
  };

  /**
   * Find prescriptions with query parameters
   */
  findPrescriptions = async (req: Request, res: Response): Promise<void> => {
    try {
      const validatedQuery = validatePrescriptionQuery(req.query);
      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      const result = await this.prescriptionService.findPrescriptions(
        validatedQuery,
        userId,
        userRole
      );

      res.json(result);
    } catch (error) {
      this.handleError(res, error, 'Failed to find prescriptions');
    }
  };

  /**
   * Get prescriptions by consultation ID
   */
  getPrescriptionsByConsultation = async (req: Request, res: Response): Promise<void> => {
    try {
      const consultationId = validateConsultationId(req.params);
      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      const result = await this.prescriptionService.getPrescriptionsByConsultation(
        consultationId,
        userId,
        userRole
      );

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.json(response);
    } catch (error) {
      this.handleError(res, error, 'Failed to get prescriptions by consultation');
    }
  };

  /**
   * Get prescriptions by patient ID
   */
  getPrescriptionsByPatient = async (req: Request, res: Response): Promise<void> => {
    try {
      const patientId = validateUserId(req.params);
      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      const query = {
        patientId: patientId,
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 20
      };

      const result = await this.prescriptionService.findPrescriptions(
        query,
        userId,
        userRole
      );

      res.json(result);
    } catch (error) {
      this.handleError(res, error, 'Failed to get prescriptions by patient');
    }
  };

  /**
   * Get prescriptions by doctor ID
   */
  getPrescriptionsByDoctor = async (req: Request, res: Response): Promise<void> => {
    try {
      const doctorId = validateUserId(req.params);
      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      const query = {
        doctorId: doctorId,
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 20
      };

      const result = await this.prescriptionService.findPrescriptions(
        query,
        userId,
        userRole
      );

      res.json(result);
    } catch (error) {
      this.handleError(res, error, 'Failed to get prescriptions by doctor');
    }
  };

  /**
   * Delete prescription
   */
  deletePrescription = async (req: Request, res: Response): Promise<void> => {
    try {
      const prescriptionId = validatePrescriptionId(req.params);
      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      await this.prescriptionService.deletePrescription(
        prescriptionId,
        userId,
        userRole,
        req.headers['x-correlation-id'] as string
      );

      const response: ApiResponse = {
        success: true,
        data: { message: 'Prescription deleted successfully' }
      };

      res.json(response);
    } catch (error) {
      this.handleError(res, error, 'Failed to delete prescription');
    }
  };

  /**
   * Handle errors and send appropriate response
   */
  private handleError(res: Response, error: any, defaultMessage: string): void {
    const correlationId = res.getHeader('x-correlation-id') as string;
    
    console.error(`${defaultMessage}:`, error);

    // Handle specific error types
    if (error.name === 'PrescriptionNotFoundError') {
      res.status(404).json({
        success: false,
        error: {
          code: 'PRESCRIPTION_NOT_FOUND',
          message: error.message,
          correlationId
        }
      });
      return;
    }

    if (error.name === 'UnauthorizedAccessError') {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: error.message,
          correlationId
        }
      });
      return;
    }

    if (error.message.includes('Validation error')) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: error.message,
          correlationId
        }
      });
      return;
    }

    if (error.message.includes('Failed to decrypt')) {
      res.status(500).json({
        success: false,
        error: {
          code: 'DECRYPTION_ERROR',
          message: 'Failed to decrypt prescription data',
          correlationId
        }
      });
      return;
    }

    // Generic server error
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: defaultMessage,
        correlationId
      }
    });
  }
}