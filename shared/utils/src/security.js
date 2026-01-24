"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TLSConfig = exports.SecurityEventLogger = exports.SecurityService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const observability_1 = require("./observability");
/**
 * Comprehensive Security Service
 * Implements security controls for OWASP Top 10 mitigations
 */
class SecurityService {
    constructor(encryptionKey) {
        this.algorithm = 'aes-256-gcm';
        if (!encryptionKey) {
            throw new Error('Security encryption key is required');
        }
        // Ensure key is 32 bytes for AES-256
        if (encryptionKey.length !== 64) {
            throw new Error('Security encryption key must be 64 hex characters (32 bytes)');
        }
        this.encryptionKey = Buffer.from(encryptionKey, 'hex');
    }
    static getInstance(encryptionKey) {
        if (!SecurityService.instance) {
            SecurityService.instance = new SecurityService(encryptionKey);
        }
        return SecurityService.instance;
    }
    /**
     * Encrypt sensitive data using AES-256-GCM
     */
    encryptSensitiveData(plaintext) {
        const iv = crypto_1.default.randomBytes(12); // 96-bit IV for GCM
        const cipher = crypto_1.default.createCipher(this.algorithm, this.encryptionKey);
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
    decryptSensitiveData(encryptedData) {
        const iv = Buffer.from(encryptedData.iv, 'hex');
        const authTag = Buffer.from(encryptedData.authTag, 'hex');
        const decipher = crypto_1.default.createDecipher(this.algorithm, this.encryptionKey);
        decipher.setAuthTag(authTag);
        let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    }
    /**
     * Generate secure random token
     */
    generateSecureToken(length = 32) {
        return crypto_1.default.randomBytes(length).toString('hex');
    }
    /**
     * Hash password with salt using bcrypt-compatible method
     */
    async hashPassword(password, saltRounds = 12) {
        const bcrypt = await Promise.resolve().then(() => __importStar(require('bcrypt')));
        return bcrypt.hash(password, saltRounds);
    }
    /**
     * Verify password against hash
     */
    async verifyPassword(password, hash) {
        const bcrypt = await Promise.resolve().then(() => __importStar(require('bcrypt')));
        return bcrypt.compare(password, hash);
    }
    /**
     * Sanitize input to prevent XSS attacks
     */
    sanitizeInput(input) {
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
    sanitizeSqlInput(input) {
        if (typeof input !== 'string') {
            return '';
        }
        return input
            .replace(/[';--]/g, '') // Remove SQL comment and statement terminators
            .replace(/\b(DROP|DELETE|INSERT|UPDATE|CREATE|ALTER|EXEC|EXECUTE)\b/gi, '') // Remove dangerous SQL keywords
            .trim();
    }
    /**
     * Generate CSRF token
     */
    generateCsrfToken() {
        return crypto_1.default.randomBytes(32).toString('hex');
    }
    /**
     * Validate CSRF token
     */
    validateCsrfToken(token, sessionToken) {
        if (!token || !sessionToken) {
            return false;
        }
        return crypto_1.default.timingSafeEqual(Buffer.from(token, 'hex'), Buffer.from(sessionToken, 'hex'));
    }
    /**
     * Check for suspicious patterns in request
     */
    detectSuspiciousActivity(req) {
        const reasons = [];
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
    validateResourceOwnership(userId, resourceOwnerId, userRole, allowedRoles = ['ADMIN']) {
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
    generateSessionId() {
        return crypto_1.default.randomBytes(32).toString('hex');
    }
    /**
     * Validate input against common injection patterns
     */
    validateInput(input, type) {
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
    isRateLimited(identifier, maxRequests, windowMs, storage = new Map()) {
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
exports.SecurityService = SecurityService;
/**
 * Security Event Logger
 */
class SecurityEventLogger {
    /**
     * Log security event
     */
    static logSecurityEvent(event, severity, details) {
        const logData = {
            event,
            severity,
            timestamp: new Date().toISOString(),
            ...details
        };
        observability_1.logger.warn('Security Event', logData);
        // For critical events, also log as error
        if (severity === 'CRITICAL') {
            observability_1.logger.error('Critical Security Event', logData);
        }
    }
    /**
     * Log authentication failure
     */
    static logAuthFailure(reason, details) {
        this.logSecurityEvent('AUTH_FAILURE', 'MEDIUM', {
            ...details,
            reason
        });
    }
    /**
     * Log authorization failure
     */
    static logAuthzFailure(reason, details) {
        this.logSecurityEvent('AUTHZ_FAILURE', 'MEDIUM', {
            ...details,
            reason
        });
    }
    /**
     * Log suspicious activity
     */
    static logSuspiciousActivity(activity, details) {
        this.logSecurityEvent('SUSPICIOUS_ACTIVITY', 'HIGH', {
            ...details,
            activity
        });
    }
    /**
     * Log data access
     */
    static logDataAccess(resource, action, details) {
        this.logSecurityEvent('DATA_ACCESS', 'LOW', {
            ...details,
            resource,
            action
        });
    }
}
exports.SecurityEventLogger = SecurityEventLogger;
/**
 * TLS Configuration Helper
 */
class TLSConfig {
    /**
     * Get secure TLS options for HTTPS server
     */
    static getSecureTLSOptions() {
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
            secureOptions: crypto.constants.SSL_OP_NO_SSLv2 |
                crypto.constants.SSL_OP_NO_SSLv3 |
                crypto.constants.SSL_OP_NO_TLSv1 |
                crypto.constants.SSL_OP_NO_TLSv1_1
        };
    }
    /**
     * Generate self-signed certificate for development
     */
    static generateSelfSignedCert() {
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
exports.TLSConfig = TLSConfig;
//# sourceMappingURL=security.js.map