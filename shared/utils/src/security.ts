import crypto from 'crypto';
import { Request } from 'express';

/**
 * Simple logger interface for security service
 */
const logger = {
  warn: (message: string, data?: any) => {
    console.warn(`[SECURITY] ${message}`, data ? JSON.stringify(data) : '');
  },
  error: (message: string, data?: any) => {
    console.error(`[SECURITY] ${message}`, data ? JSON.stringify(data) : '');
  }
};

/**
 * Comprehensive Security Service
 * Implements security controls for OWASP Top 10 mitigations
 */
export class SecurityService {
  private static instance: SecurityService;
  private encryptionKey: Buffer;
  private readonly algorithm = 'aes-256-gcm';

  private constructor(encryptionKey?: string) {
    if (!encryptionKey) {
      throw new Error('Security encryption key is required');
    }
    
    // Ensure key is 32 bytes for AES-256
    if (encryptionKey.length !== 64) {
      throw new Error('Security encryption key must be 64 hex characters (32 bytes)');
    }
    
    this.encryptionKey = Buffer.from(encryptionKey, 'hex');
  }

  public static getInstance(encryptionKey?: string): SecurityService {
    if (!SecurityService.instance) {
      SecurityService.instance = new SecurityService(encryptionKey);
    }
    return SecurityService.instance;
  }

  /**
   * Encrypt sensitive data using AES-256-GCM
   */
  public encryptSensitiveData(plaintext: string): {
    encrypted: string;
    iv: string;
    authTag: string;
  } {
    const iv = crypto.randomBytes(12); // 96-bit IV for GCM
    const cipher = crypto.createCipheriv(this.algorithm, this.encryptionKey, iv);
    
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex')
    };
  }

  /**
   * Decrypt sensitive data using AES-256-GCM
   */
  public decryptSensitiveData(encryptedData: {
    encrypted: string;
    iv: string;
    authTag: string;
  }): string {
    const iv = Buffer.from(encryptedData.iv, 'hex');
    const authTag = Buffer.from(encryptedData.authTag, 'hex');
    
    const decipher = crypto.createDecipheriv(this.algorithm, this.encryptionKey, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  /**
   * Generate secure random token
   */
  public generateSecureToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Hash password with salt using bcrypt-compatible method
   */
  public async hashPassword(password: string, saltRounds: number = 12): Promise<string> {
    const bcrypt = await import('bcrypt');
    return bcrypt.hash(password, saltRounds);
  }

  /**
   * Verify password against hash
   */
  public async verifyPassword(password: string, hash: string): Promise<boolean> {
    const bcrypt = await import('bcrypt');
    return bcrypt.compare(password, hash);
  }

  /**
   * Sanitize input to prevent XSS attacks
   */
  public sanitizeInput(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }
    
    return input
      .replace(/[<>]/g, '') // Remove angle brackets
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+=/gi, '') // Remove event handlers
      .replace(/script/gi, '') // Remove script tags
      .trim();
  }

  /**
   * Validate and sanitize SQL input to prevent SQL injection
   */
  public sanitizeSqlInput(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }
    
    return input
      .replace(/[';]/g, '') // Remove single quotes
      .replace(/-/g, '') // Remove dashes
      .replace(/\b(DROP|DELETE|INSERT|UPDATE|CREATE|ALTER|EXEC|EXECUTE)\b/gi, '') // Remove dangerous SQL keywords
      .trim();
  }

  /**
   * Generate CSRF token
   */
  public generateCsrfToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Validate CSRF token
   */
  public validateCsrfToken(token: string, sessionToken: string): boolean {
    if (!token || !sessionToken) {
      return false;
    }
    
    return crypto.timingSafeEqual(
      Buffer.from(token, 'hex'),
      Buffer.from(sessionToken, 'hex')
    );
  }

  /**
   * Check for suspicious patterns in request
   */
  public detectSuspiciousActivity(req: Request): {
    isSuspicious: boolean;
    reasons: string[];
  } {
    const reasons: string[] = [];
    
    // Check for SQL injection patterns
    const sqlPatterns = [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/gi,
      /(\b(UNION|OR|AND)\s+\d+\s*=\s*\d+)/gi,
      /(--|\/\*|\*\/|;)/g,
      /(\b(SCRIPT|JAVASCRIPT|VBSCRIPT)\b)/gi
    ];
    
    const requestString = JSON.stringify({
      query: req.query,
      body: req.body,
      params: req.params
    });
    
    for (const pattern of sqlPatterns) {
      if (pattern.test(requestString)) {
        reasons.push('Potential SQL injection detected');
        break;
      }
    }
    
    // Check for XSS patterns
    const xssPatterns = [
      /<script[^>]*>.*?<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /<iframe[^>]*>/gi,
      /<object[^>]*>/gi,
      /<embed[^>]*>/gi
    ];
    
    for (const pattern of xssPatterns) {
      if (pattern.test(requestString)) {
        reasons.push('Potential XSS attack detected');
        break;
      }
    }
    
    // Check for path traversal
    if (/\.\.\/|\.\.\\/.test(requestString)) {
      reasons.push('Path traversal attempt detected');
    }
    
    // Check for excessive request size
    const contentLength = req.get('content-length');
    if (contentLength && parseInt(contentLength) > 10 * 1024 * 1024) { // 10MB
      reasons.push('Unusually large request size');
    }
    
    // Check for suspicious user agents
    const userAgent = req.get('user-agent') || '';
    const suspiciousAgents = [
      /sqlmap/i,
      /nikto/i,
      /nessus/i,
      /burp/i,
      /nmap/i,
      /masscan/i
    ];
    
    for (const pattern of suspiciousAgents) {
      if (pattern.test(userAgent)) {
        reasons.push('Suspicious user agent detected');
        break;
      }
    }
    
    return {
      isSuspicious: reasons.length > 0,
      reasons
    };
  }

  /**
   * Validate resource ownership to prevent IDOR attacks
   */
  public validateResourceOwnership(
    userId: string,
    resourceOwnerId: string,
    userRole: string,
    allowedRoles: string[] = ['ADMIN']
  ): boolean {
    // Admin users can access any resource
    if (allowedRoles.includes(userRole)) {
      return true;
    }
    
    // Users can only access their own resources
    return userId === resourceOwnerId;
  }

  /**
   * Generate secure session ID
   */
  public generateSessionId(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Validate input against common injection patterns
   */
  public validateInput(input: string, type: 'email' | 'alphanumeric' | 'uuid' | 'general'): boolean {
    if (!input || typeof input !== 'string') {
      return false;
    }
    
    switch (type) {
      case 'email':
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input);
      case 'alphanumeric':
        return /^[a-zA-Z0-9]+$/.test(input);
      case 'uuid':
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input);
      case 'general':
        return !/[<>'";&|`$(){}[\]\\]/.test(input);
      default:
        return false;
    }
  }

  /**
   * Rate limiting helper
   */
  public isRateLimited(
    identifier: string,
    maxRequests: number,
    windowMs: number,
    storage: Map<string, { count: number; resetTime: number }> = new Map()
  ): boolean {
    const now = Date.now();
    const record = storage.get(identifier);
    
    if (!record || now > record.resetTime) {
      storage.set(identifier, { count: 1, resetTime: now + windowMs });
      return false;
    }
    
    if (record.count >= maxRequests) {
      return true;
    }
    
    record.count++;
    return false;
  }
}

/**
 * Security Event Logger
 */
export class SecurityEventLogger {
  /**
   * Log security event
   */
  public static logSecurityEvent(
    event: string,
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
    details: {
      userId?: string;
      ip?: string;
      userAgent?: string;
      path?: string;
      method?: string;
      correlationId?: string;
      additionalData?: any;
    }
  ): void {
    const logData = {
      event,
      severity,
      timestamp: new Date().toISOString(),
      ...details
    };
    
    logger.warn('Security Event', logData);
    
    // For critical events, also log as error
    if (severity === 'CRITICAL') {
      logger.error('Critical Security Event', logData);
    }
  }

  /**
   * Log authentication failure
   */
  public static logAuthFailure(
    reason: string,
    details: {
      email?: string;
      ip?: string;
      userAgent?: string;
      correlationId?: string;
    }
  ): void {
    this.logSecurityEvent('AUTH_FAILURE', 'MEDIUM', {
      ...details,
      additionalData: { reason }
    });
  }

  /**
   * Log authorization failure
   */
  public static logAuthzFailure(
    reason: string,
    details: {
      userId?: string;
      requiredRole?: string;
      userRole?: string;
      resource?: string;
      ip?: string;
      correlationId?: string;
    }
  ): void {
    this.logSecurityEvent('AUTHZ_FAILURE', 'MEDIUM', {
      ...details,
      additionalData: { reason }
    });
  }

  /**
   * Log suspicious activity
   */
  public static logSuspiciousActivity(
    activity: string,
    details: {
      userId?: string;
      ip?: string;
      userAgent?: string;
      path?: string;
      method?: string;
      correlationId?: string;
      patterns?: string[];
    }
  ): void {
    this.logSecurityEvent('SUSPICIOUS_ACTIVITY', 'HIGH', {
      ...details,
      additionalData: { activity, patterns: details.patterns }
    });
  }

  /**
   * Log data access
   */
  public static logDataAccess(
    resource: string,
    action: string,
    details: {
      userId?: string;
      resourceId?: string;
      ip?: string;
      correlationId?: string;
      success?: boolean;
    }
  ): void {
    this.logSecurityEvent('DATA_ACCESS', 'LOW', {
      ...details,
      additionalData: { resource, action, success: details.success }
    });
  }
}

/**
 * TLS Configuration Helper
 */
export class TLSConfig {
  /**
   * Get secure TLS options for HTTPS server
   */
  public static getSecureTLSOptions(): {
    secureProtocol: string;
    ciphers: string;
    honorCipherOrder: boolean;
    secureOptions: number;
    minVersion: string;
    maxVersion: string;
  } {
    const crypto = require('crypto');
    
    return {
      secureProtocol: 'TLSv1_3_method',
      ciphers: [
        'TLS_AES_256_GCM_SHA384',
        'TLS_CHACHA20_POLY1305_SHA256',
        'TLS_AES_128_GCM_SHA256',
        'ECDHE-RSA-AES256-GCM-SHA384',
        'ECDHE-RSA-AES128-GCM-SHA256'
      ].join(':'),
      honorCipherOrder: true,
      minVersion: 'TLSv1.2',
      maxVersion: 'TLSv1.3',
      secureOptions: crypto.constants.SSL_OP_NO_SSLv2 |
                    crypto.constants.SSL_OP_NO_SSLv3 |
                    crypto.constants.SSL_OP_NO_TLSv1 |
                    crypto.constants.SSL_OP_NO_TLSv1_1
    };
  }

  /**
   * Generate self-signed certificate for development
   */
  public static generateSelfSignedCert(): {
    cert: string;
    key: string;
  } {
    const forge = require('node-forge');
    
    // Generate key pair
    const keys = forge.pki.rsa.generateKeyPair(2048);
    
    // Create certificate
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date();
    cert.validity.notAfter = new Date();
    cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);
    
    const attrs = [{
      name: 'commonName',
      value: 'localhost'
    }, {
      name: 'countryName',
      value: 'US'
    }, {
      shortName: 'ST',
      value: 'California'
    }, {
      name: 'localityName',
      value: 'San Francisco'
    }, {
      name: 'organizationName',
      value: 'Amrutam Telemedicine'
    }, {
      shortName: 'OU',
      value: 'Development'
    }];
    
    cert.setSubject(attrs);
    cert.setIssuer(attrs);
    cert.sign(keys.privateKey);
    
    return {
      cert: forge.pki.certificateToPem(cert),
      key: forge.pki.privateKeyToPem(keys.privateKey)
    };
  }
}