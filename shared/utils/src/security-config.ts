/**
 * Security Configuration
 * Centralized security settings for the Amrutam Telemedicine Platform
 */

export interface SecurityConfig {
  encryption: {
    algorithm: string;
    keyLength: number;
    ivLength: number;
  };
  authentication: {
    jwtSecret: string;
    jwtRefreshSecret: string;
    jwtExpiresIn: string;
    jwtRefreshExpiresIn: string;
    bcryptRounds: number;
    mfaIssuer: string;
  };
  rateLimit: {
    windowMs: number;
    maxRequests: number;
    maxRequestsPerIP: number;
    authWindowMs: number;
    authMaxAttempts: number;
  };
  tls: {
    enabled: boolean;
    certPath: string;
    keyFile: string;
    certFile: string;
    caFile: string;
    minVersion: string;
    maxVersion: string;
    ciphers: string[];
  };
  cors: {
    origin: string[];
    credentials: boolean;
    maxAge: number;
  };
  headers: {
    hsts: {
      maxAge: number;
      includeSubDomains: boolean;
      preload: boolean;
    };
    csp: {
      defaultSrc: string[];
      scriptSrc: string[];
      styleSrc: string[];
      imgSrc: string[];
      connectSrc: string[];
      fontSrc: string[];
      objectSrc: string[];
      mediaSrc: string[];
      frameSrc: string[];
    };
  };
  audit: {
    encryptLogs: boolean;
    partitionByMonth: boolean;
    retentionMonths: number;
  };
}

/**
 * Default security configuration
 */
export const defaultSecurityConfig: SecurityConfig = {
  encryption: {
    algorithm: 'aes-256-gcm',
    keyLength: 32, // 256 bits
    ivLength: 12,  // 96 bits for GCM
  },
  authentication: {
    jwtSecret: process.env.JWT_SECRET || 'change-this-in-production',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'change-this-refresh-secret-in-production',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
    jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12'),
    mfaIssuer: process.env.MFA_ISSUER || 'Amrutam Telemedicine',
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
    maxRequestsPerIP: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS_PER_IP || '1000'),
    authWindowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    authMaxAttempts: parseInt(process.env.AUTH_RATE_LIMIT_MAX_ATTEMPTS || '5'),
  },
  tls: {
    enabled: process.env.ENABLE_HTTPS === 'true' || process.env.NODE_ENV === 'production',
    certPath: process.env.TLS_CERT_PATH || '/app/certs',
    keyFile: process.env.TLS_KEY_FILE || 'server.key',
    certFile: process.env.TLS_CERT_FILE || 'server.crt',
    caFile: process.env.TLS_CA_FILE || 'ca.crt',
    minVersion: 'TLSv1.2',
    maxVersion: 'TLSv1.3',
    ciphers: [
      'TLS_AES_256_GCM_SHA384',
      'TLS_CHACHA20_POLY1305_SHA256',
      'TLS_AES_128_GCM_SHA256',
      'ECDHE-RSA-AES256-GCM-SHA384',
      'ECDHE-RSA-AES128-GCM-SHA256',
    ],
  },
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
    credentials: process.env.CORS_CREDENTIALS === 'true',
    maxAge: parseInt(process.env.CORS_MAX_AGE || '86400'), // 24 hours
  },
  headers: {
    hsts: {
      maxAge: parseInt(process.env.HSTS_MAX_AGE || '31536000'), // 1 year
      includeSubDomains: process.env.HSTS_INCLUDE_SUBDOMAINS !== 'false',
      preload: process.env.HSTS_PRELOAD !== 'false',
    },
    csp: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  audit: {
    encryptLogs: process.env.AUDIT_ENCRYPT_LOGS !== 'false',
    partitionByMonth: process.env.AUDIT_PARTITION_BY_MONTH !== 'false',
    retentionMonths: parseInt(process.env.AUDIT_RETENTION_MONTHS || '84'), // 7 years
  },
};

/**
 * Security configuration validator
 */
export class SecurityConfigValidator {
  /**
   * Validate security configuration
   */
  public static validate(config: SecurityConfig): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate encryption settings
    if (config.encryption.keyLength < 32) {
      errors.push('Encryption key length must be at least 32 bytes for AES-256');
    }

    if (config.encryption.ivLength < 12) {
      errors.push('IV length must be at least 12 bytes for GCM mode');
    }

    // Validate authentication settings
    if (config.authentication.jwtSecret.length < 32) {
      warnings.push('JWT secret should be at least 32 characters long');
    }

    if (config.authentication.jwtSecret === 'change-this-in-production') {
      errors.push('JWT secret must be changed from default value');
    }

    if (config.authentication.bcryptRounds < 10) {
      warnings.push('BCrypt rounds should be at least 10 for security');
    }

    if (config.authentication.bcryptRounds > 15) {
      warnings.push('BCrypt rounds above 15 may cause performance issues');
    }

    // Validate rate limiting
    if (config.rateLimit.maxRequests > 1000) {
      warnings.push('High rate limit may allow abuse');
    }

    if (config.rateLimit.authMaxAttempts > 10) {
      warnings.push('High authentication attempt limit may allow brute force attacks');
    }

    // Validate TLS settings
    if (!config.tls.enabled && process.env.NODE_ENV === 'production') {
      errors.push('TLS must be enabled in production');
    }

    if (config.tls.minVersion !== 'TLSv1.2' && config.tls.minVersion !== 'TLSv1.3') {
      warnings.push('TLS minimum version should be 1.2 or higher');
    }

    // Validate CORS settings
    if (config.cors.origin.includes('*') && process.env.NODE_ENV === 'production') {
      warnings.push('Wildcard CORS origin should not be used in production');
    }

    // Validate HSTS settings
    if (config.headers.hsts.maxAge < 31536000) {
      warnings.push('HSTS max-age should be at least 1 year (31536000 seconds)');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Get security recommendations
   */
  public static getRecommendations(): string[] {
    return [
      'Use strong, unique passwords for all service accounts',
      'Rotate encryption keys regularly (every 90 days)',
      'Monitor security logs for suspicious activity',
      'Keep all dependencies up to date',
      'Perform regular security audits and penetration testing',
      'Implement proper backup and disaster recovery procedures',
      'Use environment-specific configuration files',
      'Enable audit logging for all critical operations',
      'Implement proper session management',
      'Use secure communication channels for all service-to-service communication',
    ];
  }
}

/**
 * Security metrics for monitoring
 */
export interface SecurityMetrics {
  authFailures: number;
  suspiciousActivities: number;
  rateLimitHits: number;
  tlsErrors: number;
  corsViolations: number;
  validationErrors: number;
  encryptionErrors: number;
}

/**
 * Security event types for audit logging
 */
export enum SecurityEventType {
  AUTH_SUCCESS = 'AUTH_SUCCESS',
  AUTH_FAILURE = 'AUTH_FAILURE',
  AUTHZ_FAILURE = 'AUTHZ_FAILURE',
  SUSPICIOUS_ACTIVITY = 'SUSPICIOUS_ACTIVITY',
  DATA_ACCESS = 'DATA_ACCESS',
  SECURITY_VIOLATION = 'SECURITY_VIOLATION',
  RATE_LIMIT_HIT = 'RATE_LIMIT_HIT',
  TLS_ERROR = 'TLS_ERROR',
  CORS_VIOLATION = 'CORS_VIOLATION',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  ENCRYPTION_ERROR = 'ENCRYPTION_ERROR',
}

/**
 * Security severity levels
 */
export enum SecuritySeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

/**
 * OWASP Top 10 vulnerability categories
 */
export enum OWASPCategory {
  A01_BROKEN_ACCESS_CONTROL = 'A01_BROKEN_ACCESS_CONTROL',
  A02_CRYPTOGRAPHIC_FAILURES = 'A02_CRYPTOGRAPHIC_FAILURES',
  A03_INJECTION = 'A03_INJECTION',
  A04_INSECURE_DESIGN = 'A04_INSECURE_DESIGN',
  A05_SECURITY_MISCONFIGURATION = 'A05_SECURITY_MISCONFIGURATION',
  A06_VULNERABLE_COMPONENTS = 'A06_VULNERABLE_COMPONENTS',
  A07_IDENTIFICATION_AUTH_FAILURES = 'A07_IDENTIFICATION_AUTH_FAILURES',
  A08_SOFTWARE_DATA_INTEGRITY_FAILURES = 'A08_SOFTWARE_DATA_INTEGRITY_FAILURES',
  A09_SECURITY_LOGGING_MONITORING_FAILURES = 'A09_SECURITY_LOGGING_MONITORING_FAILURES',
  A10_SERVER_SIDE_REQUEST_FORGERY = 'A10_SERVER_SIDE_REQUEST_FORGERY',
}