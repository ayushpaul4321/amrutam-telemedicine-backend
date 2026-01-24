import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { ApiError } from '../types';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export interface ValidationSchema {
  body?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
  headers?: Joi.ObjectSchema;
}

export const validateRequest = (schema: ValidationSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    const errors: any[] = [];

    // Validate request body
    if (schema.body) {
      const { error } = schema.body.validate(req.body, { abortEarly: false });
      if (error) {
        errors.push({
          location: 'body',
          details: error.details.map(detail => ({
            field: detail.path.join('.'),
            message: detail.message,
            value: detail.context?.value,
          })),
        });
      }
    }

    // Validate query parameters
    if (schema.query) {
      const { error } = schema.query.validate(req.query, { abortEarly: false });
      if (error) {
        errors.push({
          location: 'query',
          details: error.details.map(detail => ({
            field: detail.path.join('.'),
            message: detail.message,
            value: detail.context?.value,
          })),
        });
      }
    }

    // Validate path parameters
    if (schema.params) {
      const { error } = schema.params.validate(req.params, { abortEarly: false });
      if (error) {
        errors.push({
          location: 'params',
          details: error.details.map(detail => ({
            field: detail.path.join('.'),
            message: detail.message,
            value: detail.context?.value,
          })),
        });
      }
    }

    // Validate headers
    if (schema.headers) {
      const { error } = schema.headers.validate(req.headers, { abortEarly: false });
      if (error) {
        errors.push({
          location: 'headers',
          details: error.details.map(detail => ({
            field: detail.path.join('.'),
            message: detail.message,
            value: detail.context?.value,
          })),
        });
      }
    }

    if (errors.length > 0) {
      const apiError: ApiError = {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        correlationId,
        details: {
          validationErrors: errors,
        },
      };

      logger.warn('Request validation failed', {
        correlationId,
        path: req.path,
        method: req.method,
        errors,
      });

      return res.status(400).json({ error: apiError });
    }

    next();
  };
};

// Common validation schemas
export const commonSchemas = {
  uuid: Joi.string().uuid().required(),
  paginationQuery: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    sortBy: Joi.string().optional(),
    sortOrder: Joi.string().valid('asc', 'desc').default('asc'),
  }),
  idempotencyHeaders: Joi.object({
    'x-idempotency-key': Joi.string().uuid().required(),
  }).unknown(true),
};

// Specific validation schemas for different endpoints
export const validationSchemas = {
  // Auth endpoints
  login: {
    body: Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().min(8).required(),
      mfaCode: Joi.string().length(6).optional(),
    }),
  },
  
  register: {
    body: Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().min(8).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required(),
      firstName: Joi.string().min(2).max(50).required(),
      lastName: Joi.string().min(2).max(50).required(),
      role: Joi.string().valid('PATIENT', 'DOCTOR').required(),
    }),
  },

  // Booking endpoints
  createBooking: {
    body: Joi.object({
      doctorId: Joi.string().uuid().required(),
      slotId: Joi.string().uuid().required(),
      notes: Joi.string().max(500).optional(),
    }),
    headers: commonSchemas.idempotencyHeaders,
  },

  getAvailability: {
    params: Joi.object({
      doctorId: commonSchemas.uuid,
    }),
    query: Joi.object({
      startDate: Joi.date().iso().required(),
      endDate: Joi.date().iso().min(Joi.ref('startDate')).required(),
    }),
  },

  // User endpoints
  updateProfile: {
    params: Joi.object({
      userId: commonSchemas.uuid,
    }),
    body: Joi.object({
      firstName: Joi.string().min(2).max(50).optional(),
      lastName: Joi.string().min(2).max(50).optional(),
      phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
      dateOfBirth: Joi.date().max('now').optional(),
    }),
  },

  // Consultation endpoints
  createPrescription: {
    body: Joi.object({
      consultationId: Joi.string().uuid().required(),
      medications: Joi.array().items(
        Joi.object({
          name: Joi.string().required(),
          dosage: Joi.string().required(),
          frequency: Joi.string().required(),
          duration: Joi.string().required(),
          instructions: Joi.string().optional(),
        })
      ).min(1).required(),
    }),
  },
};