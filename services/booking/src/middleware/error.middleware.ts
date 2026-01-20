import { Request, Response, NextFunction } from 'express';
import { 
  BookingConflictError, 
  SlotNotAvailableError, 
  OptimisticLockError, 
  IdempotencyKeyExistsError 
} from '../types';

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    correlationId: string;
    details?: any;
  };
}

export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const correlationId = req.headers['x-correlation-id'] as string || 'unknown';

  console.error(`[${correlationId}] Error:`, {
    name: error.name,
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    body: req.body,
    params: req.params,
    query: req.query
  });

  // Handle specific booking service errors
  if (error instanceof BookingConflictError) {
    res.status(409).json({
      success: false,
      error: {
        code: 'BOOKING_CONFLICT',
        message: error.message,
        correlationId,
        details: {
          slotId: error.slotId
        }
      }
    } as ErrorResponse);
    return;
  }

  if (error instanceof SlotNotAvailableError) {
    res.status(409).json({
      success: false,
      error: {
        code: 'SLOT_NOT_AVAILABLE',
        message: error.message,
        correlationId
      }
    } as ErrorResponse);
    return;
  }

  if (error instanceof OptimisticLockError) {
    res.status(409).json({
      success: false,
      error: {
        code: 'OPTIMISTIC_LOCK_ERROR',
        message: error.message,
        correlationId
      }
    } as ErrorResponse);
    return;
  }

  if (error instanceof IdempotencyKeyExistsError) {
    res.status(409).json({
      success: false,
      error: {
        code: 'IDEMPOTENCY_KEY_EXISTS',
        message: error.message,
        correlationId,
        details: {
          existingConsultationId: error.existingConsultationId
        }
      }
    } as ErrorResponse);
    return;
  }

  // Handle database constraint violations
  if (error.message.includes('duplicate key value violates unique constraint')) {
    res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: 'Resource already exists',
        correlationId
      }
    } as ErrorResponse);
    return;
  }

  // Handle foreign key constraint violations
  if (error.message.includes('violates foreign key constraint')) {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_REFERENCE',
        message: 'Referenced resource does not exist',
        correlationId
      }
    } as ErrorResponse);
    return;
  }

  // Handle check constraint violations
  if (error.message.includes('violates check constraint')) {
    res.status(400).json({
      success: false,
      error: {
        code: 'CONSTRAINT_VIOLATION',
        message: 'Data violates business rules',
        correlationId
      }
    } as ErrorResponse);
    return;
  }

  // Handle validation errors from Joi
  if (error.name === 'ValidationError') {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: error.message,
        correlationId
      }
    } as ErrorResponse);
    return;
  }

  // Handle database connection errors
  if (error.message.includes('connection') || error.message.includes('timeout')) {
    res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database service temporarily unavailable',
        correlationId
      }
    } as ErrorResponse);
    return;
  }

  // Handle generic errors
  const statusCode = error.message.includes('not found') ? 404 : 500;
  const errorCode = statusCode === 404 ? 'RESOURCE_NOT_FOUND' : 'INTERNAL_SERVER_ERROR';
  const message = statusCode === 500 ? 'An unexpected error occurred' : error.message;

  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message,
      correlationId
    }
  } as ErrorResponse);
};

export const notFoundHandler = (req: Request, res: Response): void => {
  const correlationId = req.headers['x-correlation-id'] as string || 'unknown';
  
  res.status(404).json({
    success: false,
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.path} not found`,
      correlationId
    }
  } as ErrorResponse);
};

export const correlationIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.headers['x-correlation-id']) {
    req.headers['x-correlation-id'] = `booking-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
  
  res.setHeader('x-correlation-id', req.headers['x-correlation-id']);
  next();
};