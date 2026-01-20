import { Request, Response, NextFunction } from 'express';
import { BookingService } from '../services/booking.service';
import { 
  createBookingSchema, 
  cancelBookingSchema, 
  uuidParamSchema,
  paginationSchema
} from '../validation';
import { CreateBookingRequest, CancelBookingRequest } from '../types';

export class BookingController {
  private bookingService: BookingService;

  constructor(bookingService: BookingService) {
    this.bookingService = bookingService;
  }

  createBooking = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error, value } = createBookingSchema.validate(req.body);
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

      const request: CreateBookingRequest = value;
      const result = await this.bookingService.createBooking(request);

      res.status(201).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      next(error);
    }
  };

  getBooking = async (req: Request, res: Response, next: NextFunction) => {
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

      const consultation = await this.bookingService.getBooking(value.id);
      
      if (!consultation) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'BOOKING_NOT_FOUND',
            message: `Booking with id ${value.id} not found`,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      res.json({
        success: true,
        data: consultation
      });
    } catch (error: any) {
      next(error);
    }
  };

  getBookingsByPatient = async (req: Request, res: Response, next: NextFunction) => {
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

      const { error: queryError, value: queryValue } = paginationSchema.validate(req.query);
      if (queryError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: queryError.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const result = await this.bookingService.getBookingsByPatient(
        paramValue.id,
        queryValue.page,
        queryValue.limit
      );

      res.json({
        success: true,
        data: result.consultations,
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

  getBookingsByDoctor = async (req: Request, res: Response, next: NextFunction) => {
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

      const { error: queryError, value: queryValue } = paginationSchema.validate(req.query);
      if (queryError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: queryError.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const result = await this.bookingService.getBookingsByDoctor(
        paramValue.id,
        queryValue.page,
        queryValue.limit
      );

      res.json({
        success: true,
        data: result.consultations,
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

  cancelBooking = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { error, value } = cancelBookingSchema.validate(req.body);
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

      const request: CancelBookingRequest = value;
      const result = await this.bookingService.cancelBooking(request);

      res.json({
        success: true,
        data: result
      });
    } catch (error: any) {
      next(error);
    }
  };

  updateBookingStatus = async (req: Request, res: Response, next: NextFunction) => {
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

      const { status } = req.body;
      const validStatuses = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
      
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Status must be one of: ${validStatuses.join(', ')}`,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const consultation = await this.bookingService.updateBookingStatus(paramValue.id, status);

      res.json({
        success: true,
        data: consultation
      });
    } catch (error: any) {
      next(error);
    }
  };

  getUpcomingBookings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { doctorId, patientId, hoursAhead } = req.query;

      const consultations = await this.bookingService.getUpcomingBookings(
        doctorId as string,
        patientId as string,
        hoursAhead ? parseInt(hoursAhead as string) : 24
      );

      res.json({
        success: true,
        data: consultations
      });
    } catch (error: any) {
      next(error);
    }
  };

  getBookingsByStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status } = req.params;
      const validStatuses = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
      
      if (!validStatuses.includes(status.toUpperCase())) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Status must be one of: ${validStatuses.join(', ')}`,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const { error: queryError, value: queryValue } = paginationSchema.validate(req.query);
      if (queryError) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: queryError.details[0].message,
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const result = await this.bookingService.getBookingsByStatus(
        status.toUpperCase() as any,
        queryValue.page,
        queryValue.limit
      );

      res.json({
        success: true,
        data: result.consultations,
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

  getIdempotencyStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await this.bookingService.getIdempotencyStats();

      res.json({
        success: true,
        data: stats
      });
    } catch (error: any) {
      next(error);
    }
  };

  cleanupExpiredIdempotencyKeys = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deletedCount = await this.bookingService.cleanupExpiredIdempotencyKeys();

      res.json({
        success: true,
        data: {
          deletedCount,
          message: `Cleaned up ${deletedCount} expired idempotency keys`
        }
      });
    } catch (error: any) {
      next(error);
    }
  };
}