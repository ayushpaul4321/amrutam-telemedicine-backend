import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { JwtPayload } from '@amrutam/types';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

/**
 * JWT Authentication Middleware
 * Validates: Requirements 1.4
 */
export function authenticateToken(authService: AuthService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

      if (!token) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'MISSING_TOKEN',
            message: 'Access token is required',
            correlationId: req.headers['x-correlation-id'] || 'unknown'
          }
        });
      }

      const decoded = await authService.validateToken(token);
      req.user = decoded;
      next();
    } catch (error) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired token',
          correlationId: req.headers['x-correlation-id'] || 'unknown'
        }
      });
    }
  };
}

/**
 * Role-based Access Control Middleware
 * Validates: Requirements 1.5
 */
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication required',
          correlationId: req.headers['x-correlation-id'] || 'unknown'
        }
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: `Access denied. Required roles: ${roles.join(', ')}`,
          correlationId: req.headers['x-correlation-id'] || 'unknown',
          details: {
            userRole: req.user.role,
            requiredRoles: roles
          }
        }
      });
    }

    next();
  };
}

/**
 * Doctor-only access middleware
 * Validates: Requirements 1.5
 */
export function requireDoctor(req: Request, res: Response, next: NextFunction) {
  return requireRole('DOCTOR')(req, res, next);
}

/**
 * Admin-only access middleware
 * Validates: Requirements 1.5
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  return requireRole('ADMIN')(req, res, next);
}

/**
 * Patient or Doctor access middleware
 * Validates: Requirements 1.5
 */
export function requirePatientOrDoctor(req: Request, res: Response, next: NextFunction) {
  return requireRole('PATIENT', 'DOCTOR')(req, res, next);
}

/**
 * Self-access middleware - user can only access their own resources
 * Validates: Requirements 1.5
 */
export function requireSelfAccess(userIdParam: string = 'userId') {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication required',
          correlationId: req.headers['x-correlation-id'] || 'unknown'
        }
      });
    }

    const requestedUserId = req.params[userIdParam];
    
    // Admin can access any user's resources
    if (req.user.role === 'ADMIN') {
      return next();
    }

    // User can only access their own resources
    if (req.user.userId !== requestedUserId) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'ACCESS_DENIED',
          message: 'You can only access your own resources',
          correlationId: req.headers['x-correlation-id'] || 'unknown',
          details: {
            requestedUserId,
            authenticatedUserId: req.user.userId
          }
        }
      });
    }

    next();
  };
}