import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

/**
 * Correlation ID middleware
 * Adds a unique correlation ID to each request for tracing
 */
export const correlationIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  // Set correlation ID in request headers
  req.headers['x-correlation-id'] = correlationId;
  
  // Set correlation ID in response headers
  res.setHeader('x-correlation-id', correlationId);
  
  next();
};

/**
 * Authentication middleware
 * Extracts user information from JWT token
 */
export const authMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: {
        code: 'MISSING_TOKEN',
        message: 'Authorization token is required',
        correlationId: req.headers['x-correlation-id'] as string
      }
    });
    return;
  }

  try {
    // TODO: Implement JWT token validation
    // For now, we'll extract user info from a mock token
    const token = authHeader.substring(7);
    
    // Mock user extraction - in real implementation, validate JWT and extract user info
    const mockUser = {
      userId: 'user-123',
      email: 'user@example.com',
      role: 'DOCTOR' as const
    };

    req.user = mockUser;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid authorization token',
        correlationId: req.headers['x-correlation-id'] as string
      }
    });
  }
};

/**
 * Role-based authorization middleware
 */
export const requireRole = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const userRole = req.user?.role;
    
    if (!userRole || !allowedRoles.includes(userRole)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: `Access denied. Required roles: ${allowedRoles.join(', ')}`,
          correlationId: req.headers['x-correlation-id'] as string
        }
      });
      return;
    }
    
    next();
  };
};

/**
 * Global error handler middleware
 */
export const errorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const correlationId = req.headers['x-correlation-id'] as string;
  
  console.error('Unhandled error:', {
    error: error.message,
    stack: error.stack,
    correlationId,
    path: req.path,
    method: req.method
  });

  // Handle specific error types
  if (error.name === 'ValidationError') {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: error.message,
        correlationId,
        details: error.details
      }
    });
    return;
  }

  if (error.name === 'PHIEncryptionError') {
    res.status(500).json({
      success: false,
      error: {
        code: 'ENCRYPTION_ERROR',
        message: 'Failed to process encrypted data',
        correlationId
      }
    });
    return;
  }

  if (error.name === 'BillingEventError') {
    res.status(500).json({
      success: false,
      error: {
        code: 'BILLING_EVENT_ERROR',
        message: 'Failed to process billing event',
        correlationId
      }
    });
    return;
  }

  // Database connection errors
  if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
    res.status(503).json({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database service is temporarily unavailable',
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
      message: 'An unexpected error occurred',
      correlationId
    }
  });
};

/**
 * 404 Not Found handler
 */
export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
      correlationId: req.headers['x-correlation-id'] as string
    }
  });
};

/**
 * Request logging middleware
 */
export const requestLoggingMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();
  const correlationId = req.headers['x-correlation-id'] as string;

  // Log request
  console.log(`[${correlationId}] ${req.method} ${req.path}`, {
    query: req.query,
    body: req.method !== 'GET' ? req.body : undefined,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    userId: req.user?.userId
  });

  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${correlationId}] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });

  next();
};

// Extend Express Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
      };
    }
  }
}