import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';
import { config } from '../config';
import { AuthenticatedRequest, ApiError } from '../types';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

// Global rate limiter per IP
export const globalRateLimit = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequestsPerIp,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP, please try again later',
      correlationId: '',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    
    const error: ApiError = {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP, please try again later',
      correlationId,
      details: {
        limit: config.rateLimit.maxRequestsPerIp,
        windowMs: config.rateLimit.windowMs,
        retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
      },
    };

    logger.warn('Rate limit exceeded for IP', {
      correlationId,
      ip: req.ip,
      path: req.path,
      method: req.method,
      userAgent: req.get('User-Agent'),
    });

    res.status(429).json({ error });
  },
});

// User-specific rate limiter
export const userRateLimit = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  keyGenerator: (req: Request) => {
    return req.user?.id || req.ip || 'anonymous';
  },
  message: {
    error: {
      code: 'USER_RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this user, please try again later',
      correlationId: '',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    
    const error: ApiError = {
      code: 'USER_RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this user, please try again later',
      correlationId,
      details: {
        limit: config.rateLimit.maxRequests,
        windowMs: config.rateLimit.windowMs,
        retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
        userId: req.user?.id,
      },
    };

    logger.warn('User rate limit exceeded', {
      correlationId,
      userId: req.user?.id,
      ip: req.ip,
      path: req.path,
      method: req.method,
    });

    res.status(429).json({ error });
  },
});

// Strict rate limiter for sensitive operations
export const strictRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each user to 5 requests per windowMs
  keyGenerator: (req: Request) => {
    return req.user?.id || req.ip || 'anonymous';
  },
  message: {
    error: {
      code: 'STRICT_RATE_LIMIT_EXCEEDED',
      message: 'Too many sensitive operations, please try again later',
      correlationId: '',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    
    const error: ApiError = {
      code: 'STRICT_RATE_LIMIT_EXCEEDED',
      message: 'Too many sensitive operations, please try again later',
      correlationId,
      details: {
        limit: 5,
        windowMs: 15 * 60 * 1000,
        retryAfter: 15 * 60, // 15 minutes
        userId: req.user?.id,
      },
    };

    logger.warn('Strict rate limit exceeded', {
      correlationId,
      userId: req.user?.id,
      ip: req.ip,
      path: req.path,
      method: req.method,
    });

    res.status(429).json({ error });
  },
});