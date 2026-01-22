import { Request, Response } from 'express';
import { ConsultationService } from '../services/consultation.service';
import { 
  validateCreateConsultation,
  validateUpdateConsultation,
  validateCompleteConsultation,
  validateConsultationQuery,
  validateConsultationId,
  validateUserId
} from '../validation';
import { ApiResponse } from '@amrutam/types';

export class ConsultationController {
  constructor(private consultationService: ConsultationService) {}

  /**
   * Create a new consultation
   */
  createConsultation = async (req: Request, res: Response): Promise<void> => {
    try {
      const validatedData = validateCreateConsultation(req.body);
      
      // Add request context
      validatedData.sessionId = req.headers['x-correlation-id'] as string;
      validatedData.ipAddress = req.ip;
      validatedData.userAgent = req.get('User-Agent');

      const result = await this.consultationService.createConsultation(validatedData);

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.status(201).json(response);
    } catch (error) {
      this.handleError(res, error, 'Failed to create consultation');
    }
  };

  /**
   * Get consultation by ID
   */
  getConsultation = async (req: Request, res: Response): Promise<void> => {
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

      const result = await this.consultationService.getConsultation(consultationId, userId, userRole);

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.json(response);
    } catch (error) {
      this.handleError(res, error, 'Failed to get consultation');
    }
  };

  /**
   * Update consultation
   */
  updateConsultation = async (req: Request, res: Response): Promise<void> => {
    try {
      const consultationId = validateConsultationId(req.params);
      const validatedData = validateUpdateConsultation(req.body);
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

      const result = await this.consultationService.updateConsultation(
        consultationId,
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
      this.handleError(res, error, 'Failed to update consultation');
    }
  };

  /**
   * Complete consultation with prescriptions
   */
  completeConsultation = async (req: Request, res: Response): Promise<void> => {
    try {
      const validatedData = validateCompleteConsultation(req.body);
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

      const result = await this.consultationService.completeConsultation(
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
      this.handleError(res, error, 'Failed to complete consultation');
    }
  };

  /**
   * Find consultations with query parameters
   */
  findConsultations = async (req: Request, res: Response): Promise<void> => {
    try {
      const validatedQuery = validateConsultationQuery(req.query);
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

      const result = await this.consultationService.findConsultations(
        validatedQuery,
        userId,
        userRole
      );

      res.json(result);
    } catch (error) {
      this.handleError(res, error, 'Failed to find consultations');
    }
  };

  /**
   * Get consultations by patient ID
   */
  getConsultationsByPatient = async (req: Request, res: Response): Promise<void> => {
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

      const result = await this.consultationService.findConsultations(
        query,
        userId,
        userRole
      );

      res.json(result);
    } catch (error) {
      this.handleError(res, error, 'Failed to get consultations by patient');
    }
  };

  /**
   * Get consultations by doctor ID
   */
  getConsultationsByDoctor = async (req: Request, res: Response): Promise<void> => {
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

      const result = await this.consultationService.findConsultations(
        query,
        userId,
        userRole
      );

      res.json(result);
    } catch (error) {
      this.handleError(res, error, 'Failed to get consultations by doctor');
    }
  };

  /**
   * Cancel consultation
   */
  cancelConsultation = async (req: Request, res: Response): Promise<void> => {
    try {
      const consultationId = validateConsultationId(req.params);
      const { reason } = req.body;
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

      if (!reason || typeof reason !== 'string') {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Cancellation reason is required',
            correlationId: req.headers['x-correlation-id'] as string
          }
        });
        return;
      }

      const result = await this.consultationService.cancelConsultation(
        consultationId,
        reason,
        userId,
        userRole,
        req.headers['x-correlation-id'] as string
      );

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.json(response);
    } catch (error) {
      this.handleError(res, error, 'Failed to cancel consultation');
    }
  };

  /**
   * Handle errors and send appropriate response
   */
  private handleError(res: Response, error: any, defaultMessage: string): void {
    const correlationId = res.getHeader('x-correlation-id') as string;
    
    console.error(`${defaultMessage}:`, error);

    // Handle specific error types
    if (error.name === 'ConsultationNotFoundError') {
      res.status(404).json({
        success: false,
        error: {
          code: 'CONSULTATION_NOT_FOUND',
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

    if (error.name === 'ConsultationStatusError') {
      res.status(409).json({
        success: false,
        error: {
          code: 'INVALID_STATUS_TRANSITION',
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