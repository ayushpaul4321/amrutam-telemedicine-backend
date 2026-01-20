import { Request, Response, NextFunction } from 'express';
import { AvailabilityService } from '../services/availability.service';
import { 
  createAvailabilitySlotSchema, 
  updateAvailabilitySlotSchema, 
  availabilityQuerySchema,
  uuidParamSchema 
} from '../validation';
import { CreateAvailabilitySlotRequest, UpdateAvailabilitySlotRequest } from '../types';

export class AvailabilityController {
  private availabilityService: AvailabilityService;

  constructor(availabilityService: AvailabilityService) {
    this.availabilityService = availabilityService;
  }

  createAvailabilitySlot = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error, value } = createAvailabilitySlotSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: error.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const request: CreateAvailabilitySlotRequest = value;
      const slot = await this.availabilityService.createAvailabilitySlot(request);

      res.status(201).json({
        success: true,
        data: slot
      });
    } catch (error: any) {
      next(error);
    }
  };

  getAvailabilitySlot = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error, value } = uuidParamSchema.validate(req.params);
      if (error) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: error.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const slot = await this.availabilityService.getAvailabilitySlot(value.id);
      
      if (!slot) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'SLOT_NOT_FOUND',
            message: `Availability slot with id ${value.id} not found`,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      res.json({
        success: true,
        data: slot
      });
    } catch (error: any) {
      next(error);
    }
  };

  findAvailableSlots = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error, value } = availabilityQuerySchema.validate(req.query);
      if (error) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: error.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const result = await this.availabilityService.findAvailableSlots(value);

      res.json({
        success: true,
        data: result.slots,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages
        }
      });
    } catch (error: any) {
      next(error);
    }
  };

  updateAvailabilitySlot = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error: paramError, value: paramValue } = uuidParamSchema.validate(req.params);
      if (paramError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: paramError.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const { error: bodyError, value: bodyValue } = updateAvailabilitySlotSchema.validate(req.body);
      if (bodyError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: bodyError.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const request: UpdateAvailabilitySlotRequest = bodyValue;
      const slot = await this.availabilityService.updateAvailabilitySlot(paramValue.id, request);

      res.json({
        success: true,
        data: slot
      });
    } catch (error: any) {
      next(error);
    }
  };

  blockAvailabilitySlot = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error: paramError, value: paramValue } = uuidParamSchema.validate(req.params);
      if (paramError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: paramError.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const { version } = req.body;
      if (typeof version !== 'number') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Version number is required',
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const slot = await this.availabilityService.blockAvailabilitySlot(paramValue.id, version);

      res.json({
        success: true,
        data: slot
      });
    } catch (error: any) {
      next(error);
    }
  };

  unblockAvailabilitySlot = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error: paramError, value: paramValue } = uuidParamSchema.validate(req.params);
      if (paramError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: paramError.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const { version } = req.body;
      if (typeof version !== 'number') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Version number is required',
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const slot = await this.availabilityService.unblockAvailabilitySlot(paramValue.id, version);

      res.json({
        success: true,
        data: slot
      });
    } catch (error: any) {
      next(error);
    }
  };

  getDoctorAvailability = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error: paramError, value: paramValue } = uuidParamSchema.validate(req.params);
      if (paramError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: paramError.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'startDate and endDate are required',
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const slots = await this.availabilityService.getDoctorAvailability(
        paramValue.id,
        new Date(startDate as string),
        new Date(endDate as string)
      );

      res.json({
        success: true,
        data: slots
      });
    } catch (error: any) {
      next(error);
    }
  };

  getBookingStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { doctorId, startDate, endDate } = req.query;

      const stats = await this.availabilityService.getBookingStats(
        doctorId as string,
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );

      res.json({
        success: true,
        data: stats
      });
    } catch (error: any) {
      next(error);
    }
  };

  deleteAvailabilitySlot = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error, value } = uuidParamSchema.validate(req.params);
      if (error) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: error.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const deleted = await this.availabilityService.deleteAvailabilitySlot(value.id);
      
      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'SLOT_NOT_FOUND',
            message: `Availability slot with id ${value.id} not found`,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      res.status(204).send();
    } catch (error: any) {
      next(error);
    }
  };

  bulkCreateAvailabilitySlots = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { slots } = req.body;
      
      if (!Array.isArray(slots) || slots.length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'slots array is required and must not be empty',
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      // Validate each slot
      for (let i = 0; i < slots.length; i++) {
        const { error } = createAvailabilitySlotSchema.validate(slots[i]);
        if (error) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: `Slot ${i}: ${error.details[0].message}`,
              correlationId: req.headers['x-correlation-id'] || 'unknown'
            }
          });
        }
      }

      const createdSlots = await this.availabilityService.bulkCreateAvailabilitySlots(slots);

      res.status(201).json({
        success: true,
        data: createdSlots
      });
    } catch (error: any) {
      next(error);
    }
  };
}