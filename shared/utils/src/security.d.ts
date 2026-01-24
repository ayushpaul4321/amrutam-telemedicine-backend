import { Request } from 'express';
/**
 * Comprehensive Security Service
 * Implements security controls for OWASP Top 10 mitigations
 */
export declare class SecurityService {
    private static instance;
    private encryptionKey;
    private readonly algorithm;
    private constructor();
    static getInstance(encryptionKey?: string): SecurityService;
    /**
     * Encrypt sensitive data using AES-256-GCM
     */
    encryptSensitiveData(plaintext: string): {
        encrypted: string;
        iv: string;
        authTag: string;
    };
    /**
     * Decrypt sensitive data using AES-256-GCM
     */
    decryptSensitiveData(encryptedData: {
        encrypted: string;
        iv: string;
        authTag: string;
    }): string;
    /**
     * Generate secure random token
     */
    generateSecureToken(length?: number): string;
    /**
     * Hash password with salt using bcrypt-compatible method
     */
    hashPassword(password: string, saltRounds?: number): Promise<string>;
    /**
     * Verify password against hash
     */
    verifyPassword(password: string, hash: string): Promise<boolean>;
    /**
     * Sanitize input to prevent XSS attacks
     */
    sanitizeInput(input: string): string;
    /**
     * Validate and sanitize SQL input to prevent SQL injection
     */
    sanitizeSqlInput(input: string): string;
    /**
     * Generate CSRF token
     */
    generateCsrfToken(): string;
    /**
     * Validate CSRF token
     */
    validateCsrfToken(token: string, sessionToken: string): boolean;
    /**
     * Check for suspicious patterns in request
     */
    detectSuspiciousActivity(req: Request): {
        isSuspicious: boolean;
        reasons: string[];
    };
    /**
     * Validate resource ownership to prevent IDOR attacks
     */
    validateResourceOwnership(userId: string, resourceOwnerId: string, userRole: string, allowedRoles?: string[]): boolean;
    /**
     * Generate secure session ID
     */
    generateSessionId(): string;
    /**
     * Validate input against common injection patterns
     */
    validateInput(input: string, type: 'email' | 'alphanumeric' | 'uuid' | 'general'): boolean;
    /**
     * Rate limiting helper
     */
    isRateLimited(identifier: string, maxRequests: number, windowMs: number, storage?: Map<string, {
        count: number;
        resetTime: number;
    }>): boolean;
}
/**
 * Security Event Logger
 */
export declare class SecurityEventLogger {
    /**
     * Log security event
     */
    static logSecurityEvent(event: string, severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL', details: {
        userId?: string;
        ip?: string;
        userAgent?: string;
        path?: string;
        method?: string;
        correlationId?: string;
        additionalData?: any;
    }): void;
    /**
     * Log authentication failure
     */
    static logAuthFailure(reason: string, details: {
        email?: string;
        ip?: string;
        userAgent?: string;
        correlationId?: string;
    }): void;
    /**
     * Log authorization failure
     */
    static logAuthzFailure(reason: string, details: {
        userId?: string;
        requiredRole?: string;
        userRole?: string;
        resource?: string;
        ip?: string;
        correlationId?: string;
    }): void;
    /**
     * Log suspicious activity
     */
    static logSuspiciousActivity(activity: string, details: {
        userId?: string;
        ip?: string;
        userAgent?: string;
        path?: string;
        method?: string;
        correlationId?: string;
        patterns?: string[];
    }): void;
    /**
     * Log data access
     */
    static logDataAccess(resource: string, action: string, details: {
        userId?: string;
        resourceId?: string;
        ip?: string;
        correlationId?: string;
        success?: boolean;
    }): void;
}
/**
 * TLS Configuration Helper
 */
export declare class TLSConfig {
    /**
     * Get secure TLS options for HTTPS server
     */
    static getSecureTLSOptions(): {
        secureProtocol: string;
        ciphers: string;
        honorCipherOrder: boolean;
        secureOptions: number;
    };
    /**
     * Generate self-signed certificate for development
     */
    static generateSelfSignedCert(): {
        cert: string;
        key: string;
    };
}
//# sourceMappingURL=security.d.ts.map