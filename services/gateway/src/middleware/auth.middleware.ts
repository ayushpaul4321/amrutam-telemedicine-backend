import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { AuthenticatedRequest, ApiError } from '../types';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export interface JwtPayload {
  id: string;
  email: string;
  role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
  mfaEnabled?: boolean;
  iat?: number;
  exp?: number;
}

export const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      const error: ApiError = {
        code: 'MISSING_TOKEN',
        message: 'Access token is required',
        correlationId,
      };
      
      logger.warn('Authentication failed: Missing token', {
        correlationId,
        path: req.path,
        method: req.method,
        ip: req.ip,
      });
      
      return res.status(401).json({ error });
    }

    jwt.verify(token, config.jwtSecret, (err, decoded) => {
      if (err) {
        const error: ApiError = {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired token',
          correlationId,
        };
        
        logger.warn('Authentication failed: Invalid token', {
          correlationId,
          error: err.message,
          path: req.path,
          method: req.method,
          ip: req.ip,
        });
        
        return res.status(401).json({ error });
      }

      const payload = decoded as JwtPayload;
      req.user = {
        id: payload.id,
        email: payload.email,
        role: payload.role,
        mfaEnabled: payload.mfaEnabled,
      };

      logger.debug('Authentication successful', {
        correlationId,
        userId: req.user.id,
        role: req.user.role,
        path: req.path,
        method: req.method,
      });

      next();
    });
  } catch (error) {
    const apiError: ApiError = {
      code: 'AUTH_ERROR',
      message: 'Authentication error occurred',
      correlationId,
    };
    
    logger.error('Authentication middleware error', {
      correlationId,
      error: error instanceof Error ? error.message : 'Unknown error',
      path: req.path,
      method: req.method,
    });
    
    res.status(500).json({ error: apiError });
  }
};

export const requireRole = (roles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    
    if (!req.user) {
      const error: ApiError = {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
        correlationId,
      };
      
      return res.status(401).json({ error });
    }

    if (!roles.includes(req.user.role)) {
      const error: ApiError = {
        code: 'FORBIDDEN',
        message: 'Insufficient permissions',
        correlationId,
        details: {
          requiredRoles: roles,
          userRole: req.user.role,
        },
      };
      
      logger.warn('Authorization failed: Insufficient permissions', {
        correlationId,
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: roles,
        path: req.path,
        method: req.method,
      });
      
      return res.status(403).json({ error });
    }

    next();
  };
};

export const optionalAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      mfaEnabled: decoded.mfaEnabled,
    };
  } catch (error) {
    // Ignore invalid tokens for optional auth
    logger.debug('Optional auth: Invalid token ignored', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }

  next();
};