import { Request, Response, NextFunction } from 'express';
import { SecurityService, SecurityEventLogger, SecurityMonitoringService } from '@amrutam/utils';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

/**
 * OWASP Top 10 Security Middleware
 * Implements comprehensive security controls for common web application vulnerabilities
 */

// Initialize security service and monitoring
const securityService = SecurityService.getInstance(
  process.env.SECURITY_ENCRYPTION_KEY || 'default-key-change-in-production-64-hex-chars-required'
);
const securityMonitoring = SecurityMonitoringService.getInstance();

/**
 * A01:2021 – Broken Access Control (IDOR Prevention)
 */
export const preventIDOR = (req: Request, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  // Extract resource ID from URL parameters
  const resourceId = req.params.id || req.params.userId || req.params.doctorId || req.params.consultationId;
  
  if (resourceId && req.user) {
    // Validate UUID format to prevent injection
    if (!securityService.validateInput(resourceId, 'uuid')) {
      SecurityEventLogger.logSuspiciousActivity('Invalid resource ID format', {
        userId: req.user.id,
        ip: req.ip,
        path: req.path,
        method: req.method,
        correlationId,
        patterns: ['Invalid UUID format']
      });
      
      return res.status(400).json({
        error: {
          code: 'INVALID_RESOURCE_ID',
          message: 'Invalid resource identifier format',
          correlationId
        }
      });
    }
    
    // For user-specific resources, validate ownership
    if (req.path.includes('/users/') || req.path.includes('/profile')) {
      const isAuthorized = securityService.validateResourceOwnership(
        req.user.id,
        resourceId,
        req.user.role,
        ['ADMIN']
      );
      
      if (!isAuthorized) {
        SecurityEventLogger.logAuthzFailure('IDOR attempt detected', {
          userId: req.user.id,
          requiredRole: 'OWNER_OR_ADMIN',
          userRole: req.user.role,
          resource: req.path,
          ip: req.ip,
          correlationId
        });
        
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'Access denied to this resource',
            correlationId
          }
        });
      }
    }
  }
  
  next();
};

/**
 * A02:2021 – Cryptographic Failures (Sensitive Data Protection)
 */
export const sensitiveDataProtection = (req: Request, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  // Ensure HTTPS in production
  if (process.env.NODE_ENV === 'production' && !req.secure && req.get('x-forwarded-proto') !== 'https') {
    SecurityEventLogger.logSecurityEvent('INSECURE_CONNECTION', 'HIGH', {
      ip: req.ip,
      path: req.path,
      method: req.method,
      correlationId
    });
    
    return res.status(426).json({
      error: {
        code: 'UPGRADE_REQUIRED',
        message: 'HTTPS required for this endpoint',
        correlationId
      }
    });
  }
  
  // Add security headers for sensitive data protection
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  
  next();
};

/**
 * A03:2021 – Injection (SQL, NoSQL, XSS, etc.)
 */
export const injectionPrevention = (req: Request, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  // Use advanced security monitoring for threat detection
  const analysisResult = securityMonitoring.analyzeRequest({
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    path: req.path,
    method: req.method,
    query: req.query,
    body: req.body,
    headers: req.headers,
    userId: req.user?.id,
    correlationId
  });

  // Block request if high risk or IP is blocked
  if (analysisResult.shouldBlock || securityMonitoring.isIPBlocked(req.ip)) {
    SecurityEventLogger.logSuspiciousActivity('Request blocked by security monitoring', {
      userId: req.user?.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.path,
      method: req.method,
      correlationId,
      patterns: analysisResult.threats.map(t => t.description)
    });
    
    return res.status(403).json({
      error: {
        code: 'SECURITY_VIOLATION',
        message: 'Request blocked due to security policy violation',
        correlationId
      }
    });
  }

  // Log threats if any detected
  if (analysisResult.threats.length > 0) {
    SecurityEventLogger.logSuspiciousActivity('Security threats detected', {
      userId: req.user?.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.path,
      method: req.method,
      correlationId,
      patterns: analysisResult.threats.map(t => `${t.type}: ${t.description}`)
    });

    // Add security headers for high-risk requests
    if (analysisResult.riskScore > 50) {
      res.setHeader('X-Security-Risk-Score', analysisResult.riskScore.toString());
      res.setHeader('X-Security-Recommendations', analysisResult.recommendations.join('; '));
    }
  }
  
  // Sanitize string inputs in body and query
  if (req.body && typeof req.body === 'object') {
    sanitizeObject(req.body);
  }
  
  if (req.query && typeof req.query === 'object') {
    sanitizeObject(req.query);
  }
  
  next();
};

/**
 * A04:2021 – Insecure Design (Security by Design)
 */
export const secureDesignEnforcement = (req: Request, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  // Enforce secure defaults
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  // Validate content type for POST/PUT requests
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentType = req.get('Content-Type');
    const allowedTypes = ['application/json', 'application/x-www-form-urlencoded', 'multipart/form-data'];
    
    if (!contentType || !allowedTypes.some(type => contentType.includes(type))) {
      return res.status(415).json({
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Content-Type must be application/json',
          correlationId
        }
      });
    }
  }
  
  next();
};

/**
 * A05:2021 – Security Misconfiguration
 */
export const securityConfiguration = (req: Request, res: Response, next: NextFunction) => {
  // Remove server information disclosure
  res.removeHeader('X-Powered-By');
  res.removeHeader('Server');
  
  // Add security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  // Strict Transport Security (HSTS)
  if (req.secure || req.get('x-forwarded-proto') === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  
  next();
};

/**
 * A06:2021 – Vulnerable and Outdated Components
 * (Handled by dependency scanning and updates - not middleware)
 */

/**
 * A07:2021 – Identification and Authentication Failures
 */
export const authenticationSecurity = (req: Request, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  // Check for brute force patterns
  const ip = req.ip;
  const path = req.path;
  
  // Rate limiting for authentication endpoints
  if (path.includes('/auth/login') || path.includes('/auth/register')) {
    const rateLimitKey = `auth_${ip}`;
    const isLimited = securityService.isRateLimited(rateLimitKey, 5, 15 * 60 * 1000); // 5 attempts per 15 minutes
    
    if (isLimited) {
      SecurityEventLogger.logSecurityEvent('BRUTE_FORCE_ATTEMPT', 'HIGH', {
        ip,
        path,
        method: req.method,
        correlationId
      });
      
      return res.status(429).json({
        error: {
          code: 'TOO_MANY_AUTH_ATTEMPTS',
          message: 'Too many authentication attempts. Please try again later.',
          correlationId,
          retryAfter: 900 // 15 minutes
        }
      });
    }
  }
  
  next();
};

/**
 * A08:2021 – Software and Data Integrity Failures
 */
export const integrityProtection = (req: Request, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  // Validate request integrity for critical operations
  if (['POST', 'PUT', 'DELETE'].includes(req.method)) {
    // Check for required headers
    if (!req.get('Content-Type')) {
      return res.status(400).json({
        error: {
          code: 'MISSING_CONTENT_TYPE',
          message: 'Content-Type header is required',
          correlationId
        }
      });
    }
    
    // Validate idempotency key for write operations
    if (['POST', 'PUT'].includes(req.method) && req.path.includes('/bookings')) {
      const idempotencyKey = req.get('X-Idempotency-Key');
      if (!idempotencyKey || !securityService.validateInput(idempotencyKey, 'uuid')) {
        return res.status(400).json({
          error: {
            code: 'MISSING_IDEMPOTENCY_KEY',
            message: 'X-Idempotency-Key header is required for this operation',
            correlationId
          }
        });
      }
    }
  }
  
  next();
};

/**
 * A09:2021 – Security Logging and Monitoring Failures
 */
export const securityLogging = (req: Request, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  const startTime = Date.now();
  
  // Log security-relevant events
  if (req.user) {
    SecurityEventLogger.logDataAccess(req.path, req.method, {
      userId: req.user.id,
      ip: req.ip,
      correlationId
    });
  }
  
  // Override response to log completion
  const originalSend = res.send.bind(res);
  res.send = function(body: any) {
    const duration = Date.now() - startTime;
    
    // Log failed requests
    if (res.statusCode >= 400) {
      SecurityEventLogger.logSecurityEvent('REQUEST_FAILED', 'MEDIUM', {
        userId: req.user?.id,
        ip: req.ip,
        path: req.path,
        method: req.method,
        statusCode: res.statusCode,
        duration,
        correlationId
      });
    }
    
    return originalSend(body);
  };
  
  next();
};

/**
 * A10:2021 – Server-Side Request Forgery (SSRF)
 */
export const ssrfPrevention = (req: Request, res: Response, next: NextFunction) => {
  const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  
  // Check for SSRF patterns in request body
  if (req.body && typeof req.body === 'object') {
    const bodyString = JSON.stringify(req.body);
    
    // Check for internal network addresses
    const internalPatterns = [
      /localhost/gi,
      /127\.0\.0\.1/g,
      /192\.168\./g,
      /10\./g,
      /172\.(1[6-9]|2[0-9]|3[01])\./g,
      /0\.0\.0\.0/g,
      /::1/g,
      /file:\/\//gi,
      /ftp:\/\//gi
    ];
    
    for (const pattern of internalPatterns) {
      if (pattern.test(bodyString)) {
        SecurityEventLogger.logSuspiciousActivity('SSRF attempt detected', {
          userId: req.user?.id,
          ip: req.ip,
          path: req.path,
          method: req.method,
          correlationId,
          patterns: ['Internal network address in request']
        });
        
        return res.status(400).json({
          error: {
            code: 'INVALID_URL',
            message: 'Invalid URL or address provided',
            correlationId
          }
        });
      }
    }
  }
  
  next();
};

/**
 * Helper function to sanitize object properties
 */
function sanitizeObject(obj: any): void {
  if (!obj || typeof obj !== 'object') {
    return;
  }
  
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      if (typeof obj[key] === 'string') {
        obj[key] = securityService.sanitizeInput(obj[key]);
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        sanitizeObject(obj[key]);
      }
    }
  }
}

/**
 * Comprehensive OWASP security middleware stack
 */
export const owaspSecurityStack = [
  securityConfiguration,
  sensitiveDataProtection,
  injectionPrevention,
  preventIDOR,
  secureDesignEnforcement,
  authenticationSecurity,
  integrityProtection,
  securityLogging,
  ssrfPrevention
];