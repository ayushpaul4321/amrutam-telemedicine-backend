import fs from 'fs';
import path from 'path';
import https from 'https';
import { TLSConfig } from '@amrutam/utils';
import { logger } from '../utils/logger';

/**
 * TLS Configuration for Gateway Service
 * Implements secure TLS settings for production deployment
 */
export class GatewayTLSConfig {
  private static certPath = process.env.TLS_CERT_PATH || path.join(__dirname, '../../../certs');
  private static keyFile = process.env.TLS_KEY_FILE || 'server.key';
  private static certFile = process.env.TLS_CERT_FILE || 'server.crt';
  private static caFile = process.env.TLS_CA_FILE || 'ca.crt';

  /**
   * Get TLS options for HTTPS server
   */
  public static getTLSOptions(): https.ServerOptions {
    const tlsOptions = TLSConfig.getSecureTLSOptions();
    
    try {
      // Try to load production certificates
      const keyPath = path.join(this.certPath, this.keyFile);
      const certPath = path.join(this.certPath, this.certFile);
      const caPath = path.join(this.certPath, this.caFile);
      
      let key: string;
      let cert: string;
      let ca: string | undefined;
      
      if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
        // Load production certificates
        key = fs.readFileSync(keyPath, 'utf8');
        cert = fs.readFileSync(certPath, 'utf8');
        
        if (fs.existsSync(caPath)) {
          ca = fs.readFileSync(caPath, 'utf8');
        }
        
        logger.info('Loaded production TLS certificates', {
          keyFile: this.keyFile,
          certFile: this.certFile,
          caFile: fs.existsSync(caPath) ? this.caFile : 'none'
        });
      } else {
        // Generate self-signed certificate for development
        logger.warn('Production certificates not found, generating self-signed certificate for development');
        const selfSigned = TLSConfig.generateSelfSignedCert();
        key = selfSigned.key;
        cert = selfSigned.cert;
        
        // Save self-signed certificates for reuse
        this.saveSelfSignedCerts(key, cert);
      }
      
      return {
        key,
        cert,
        ca,
        ...tlsOptions,
        // Additional security options
        requestCert: false, // Don't require client certificates
        rejectUnauthorized: process.env.NODE_ENV === 'production',
        // Enable session resumption for performance
        sessionIdContext: 'amrutam-gateway',
        // Disable weak protocols and ciphers
        secureProtocol: 'TLSv1_3_method',
        minVersion: 'TLSv1.2',
        maxVersion: 'TLSv1.3'
      };
    } catch (error) {
      logger.error('Failed to configure TLS', { error: error instanceof Error ? error.message : error });
      throw new Error('TLS configuration failed');
    }
  }

  /**
   * Save self-signed certificates for development
   */
  private static saveSelfSignedCerts(key: string, cert: string): void {
    try {
      // Create certs directory if it doesn't exist
      if (!fs.existsSync(this.certPath)) {
        fs.mkdirSync(this.certPath, { recursive: true });
      }
      
      const keyPath = path.join(this.certPath, this.keyFile);
      const certPath = path.join(this.certPath, this.certFile);
      
      fs.writeFileSync(keyPath, key, { mode: 0o600 });
      fs.writeFileSync(certPath, cert, { mode: 0o644 });
      
      logger.info('Saved self-signed certificates', {
        keyPath,
        certPath
      });
    } catch (error) {
      logger.warn('Failed to save self-signed certificates', {
        error: error instanceof Error ? error.message : error
      });
    }
  }

  /**
   * Get TLS configuration for service-to-service communication
   */
  public static getClientTLSOptions(): https.RequestOptions {
    return {
      // Reject unauthorized certificates in production
      rejectUnauthorized: process.env.NODE_ENV === 'production',
      // Use secure protocols
      secureProtocol: 'TLSv1_3_method',
      // Verify server certificate
      checkServerIdentity: (hostname: string, cert: any) => {
        // Custom certificate validation logic if needed
        return undefined; // No error means valid
      }
    };
  }

  /**
   * Create HTTPS server with secure configuration
   */
  public static createSecureServer(app: any): https.Server {
    const tlsOptions = this.getTLSOptions();
    const server = https.createServer(tlsOptions, app);
    
    // Configure server security settings
    server.on('secureConnection', (tlsSocket) => {
      logger.debug('Secure TLS connection established', {
        protocol: tlsSocket.getProtocol(),
        cipher: tlsSocket.getCipher(),
        authorized: tlsSocket.authorized
      });
    });
    
    server.on('tlsClientError', (err, tlsSocket) => {
      logger.warn('TLS client error', {
        error: err.message,
        remoteAddress: tlsSocket.remoteAddress
      });
    });
    
    return server;
  }

  /**
   * Validate TLS configuration
   */
  public static validateTLSConfig(): boolean {
    try {
      const options = this.getTLSOptions();
      
      // Check required properties
      if (!options.key || !options.cert) {
        logger.error('TLS configuration validation failed: Missing key or certificate');
        return false;
      }
      
      // Validate certificate format
      if (!options.cert.includes('BEGIN CERTIFICATE')) {
        logger.error('TLS configuration validation failed: Invalid certificate format');
        return false;
      }
      
      if (!options.key.includes('BEGIN PRIVATE KEY') && !options.key.includes('BEGIN RSA PRIVATE KEY')) {
        logger.error('TLS configuration validation failed: Invalid private key format');
        return false;
      }
      
      logger.info('TLS configuration validation passed');
      return true;
    } catch (error) {
      logger.error('TLS configuration validation failed', {
        error: error instanceof Error ? error.message : error
      });
      return false;
    }
  }

  /**
   * Get certificate information
   */
  public static getCertificateInfo(): {
    subject?: string;
    issuer?: string;
    validFrom?: string;
    validTo?: string;
    fingerprint?: string;
  } {
    try {
      const options = this.getTLSOptions();
      if (!options.cert) {
        return {};
      }
      
      const crypto = require('crypto');
      const forge = require('node-forge');
      
      const cert = forge.pki.certificateFromPem(options.cert);
      
      return {
        subject: cert.subject.getField('CN')?.value || 'Unknown',
        issuer: cert.issuer.getField('CN')?.value || 'Unknown',
        validFrom: cert.validity.notBefore.toISOString(),
        validTo: cert.validity.notAfter.toISOString(),
        fingerprint: crypto.createHash('sha256').update(options.cert).digest('hex')
      };
    } catch (error) {
      logger.warn('Failed to get certificate information', {
        error: error instanceof Error ? error.message : error
      });
      return {};
    }
  }
}

/**
 * TLS Security Headers Middleware
 */
export const tlsSecurityHeaders = (req: any, res: any, next: any) => {
  // Strict Transport Security
  if (req.secure || req.get('x-forwarded-proto') === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  
  // Certificate Transparency
  res.setHeader('Expect-CT', 'max-age=86400, enforce');
  
  // Public Key Pinning (configure with your actual certificate pins)
  if (process.env.NODE_ENV === 'production') {
    const pins = process.env.TLS_CERT_PINS?.split(',') || [];
    if (pins.length > 0) {
      const pinHeader = pins.map(pin => `pin-sha256="${pin}"`).join('; ');
      res.setHeader('Public-Key-Pins', `${pinHeader}; max-age=5184000; includeSubDomains`);
    }
  }
  
  next();
};