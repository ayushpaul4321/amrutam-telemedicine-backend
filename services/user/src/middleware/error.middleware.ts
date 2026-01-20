import { Request, Response, NextFunction } from 'express';
import { ValidationError, NotFoundError, ConflictError, DatabaseError } from '@amrutam/utils';
import { ApiResponse } from '@amrutam/types';
import { v4 as uuid } from 'uuid';

export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const correlationId = uuid();
  
  console.error(`[${correlationId}] Error:`, {
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    body: req.body,
    params: req.params,
    query: req.query
  });

  let statusCode = 500;
  let errorCode = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';

  if (error instanceof ValidationError) {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    message = error.message;
  } else if (error instanceof NotFoundError) {
    statusCode = 404;
    errorCode = 'NOT_FOUND';
    message = error.message;
  } else if (error instanceof ConflictError) {
    statusCode = 409;
    errorCode = 'CONFLICT';
    message = error.message;
  } else if (error instanceof DatabaseError) {
    statusCode = 500;
    errorCode = 'DATABASE_ERROR';
    message = 'Database operation failed';
  }

  const response: ApiResponse = {
    success: false,
    error: {
      code: errorCode,
      message,
      correlationId,
      ...(process.env.NODE_ENV === 'development' && {
        details: {
          stack: error.stack,
          originalError: error.message
        }
      })
    }
  };

  res.status(statusCode).json(response);
};

export const notFoundHandler = (req: Request, res: Response): void => {
  const response: ApiResponse = {
    success: false,
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.path} not found`,
      correlationId: uuid()
    }
  };

  res.status(404).json(response);
};