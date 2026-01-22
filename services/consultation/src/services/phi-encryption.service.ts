import crypto from 'crypto';
import { EncryptedPHI, PHIEncryptionMetadata, PHIEncryptionError } from '../types';

/**
 * PHI (Protected Health Information) Encryption Service
 * Implements AES-256-GCM encryption for medical data at rest
 * Follows HIPAA compliance requirements for data protection
 */
export class PHIEncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyVersion = '1.0';
  private readonly encryptionKey: Buffer;

  constructor(encryptionKey?: string) {
    if (!encryptionKey) {
      throw new PHIEncryptionError('PHI encryption key is required');
    }

    // Ensure the key is 32 bytes (256 bits) for AES-256
    if (encryptionKey.length !== 64) { // 32 bytes = 64 hex characters
      throw new PHIEncryptionError('PHI encryption key must be 64 hex characters (32 bytes)');
    }

    try {
      this.encryptionKey = Buffer.from(encryptionKey, 'hex');
    } catch (error) {
      throw new PHIEncryptionError('Invalid PHI encryption key format. Must be hex encoded.');
    }
  }

  /**
   * Encrypt PHI data using AES-256-GCM
   * @param plaintext - The sensitive data to encrypt
   * @returns Encrypted data with metadata
   */
  public encrypt(plaintext: string): EncryptedPHI {
    try {
      // Generate a random 12-byte IV for GCM mode
      const iv = crypto.randomBytes(12);
      
      // Create cipher
      const cipher = crypto.createCipher(this.algorithm, this.encryptionKey);
      cipher.setAAD(Buffer.from(this.keyVersion)); // Additional authenticated data
      
      // Encrypt the data
      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      // Get the authentication tag
      const authTag = cipher.getAuthTag();

      const metadata: PHIEncryptionMetadata = {
        algorithm: this.algorithm,
        keyVersion: this.keyVersion,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex')
      };

      return {
        encryptedData: encrypted,
        metadata
      };
    } catch (error) {
      throw new PHIEncryptionError(`Failed to encrypt PHI data: ${error}`);
    }
  }

  /**
   * Decrypt PHI data using AES-256-GCM
   * @param encryptedPHI - The encrypted data with metadata
   * @returns Decrypted plaintext
   */
  public decrypt(encryptedPHI: EncryptedPHI): string {
    try {
      const { encryptedData, metadata } = encryptedPHI;

      // Validate algorithm
      if (metadata.algorithm !== this.algorithm) {
        throw new PHIEncryptionError(`Unsupported encryption algorithm: ${metadata.algorithm}`);
      }

      // Convert hex strings back to buffers
      const iv = Buffer.from(metadata.iv, 'hex');
      const authTag = Buffer.from(metadata.authTag, 'hex');

      // Create decipher
      const decipher = crypto.createDecipher(metadata.algorithm, this.encryptionKey);
      decipher.setAAD(Buffer.from(metadata.keyVersion));
      decipher.setAuthTag(authTag);

      // Decrypt the data
      let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      throw new PHIEncryptionError(`Failed to decrypt PHI data: ${error}`);
    }
  }

  /**
   * Encrypt multiple PHI fields in an object
   * @param data - Object containing PHI fields to encrypt
   * @param phiFields - Array of field names that contain PHI
   * @returns Object with encrypted PHI fields
   */
  public encryptObject<T extends Record<string, any>>(
    data: T, 
    phiFields: (keyof T)[]
  ): any {
    const result = { ...data };

    for (const field of phiFields) {
      if (data[field] !== undefined && data[field] !== null) {
        const fieldValue = String(data[field]);
        const encryptedField = `${String(field)}_encrypted`;
        
        // Encrypt the field and store in new field
        (result as any)[encryptedField] = this.encrypt(fieldValue);
        
        // Remove the original plaintext field
        delete result[field];
      }
    }

    return result;
  }

  /**
   * Decrypt multiple PHI fields in an object
   * @param data - Object containing encrypted PHI fields
   * @param phiFields - Array of original field names that were encrypted
   * @returns Object with decrypted PHI fields
   */
  public decryptObject<T extends Record<string, any>>(
    data: T, 
    phiFields: string[]
  ): any {
    const result = { ...data };

    for (const field of phiFields) {
      const encryptedField = `${field}_encrypted`;
      
      if (data[encryptedField] !== undefined && data[encryptedField] !== null) {
        // Decrypt the field and restore original field name
        (result as any)[field] = this.decrypt(data[encryptedField] as EncryptedPHI);
        
        // Remove the encrypted field
        delete result[encryptedField];
      }
    }

    return result;
  }

  /**
   * Generate a new encryption key for key rotation
   * @returns New 256-bit encryption key as hex string
   */
  public static generateEncryptionKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Validate encryption key format
   * @param key - The encryption key to validate
   * @returns True if valid, false otherwise
   */
  public static validateEncryptionKey(key: string): boolean {
    try {
      if (key.length !== 64) return false;
      Buffer.from(key, 'hex');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get encryption service metadata
   * @returns Service configuration information
   */
  public getMetadata() {
    return {
      algorithm: this.algorithm,
      keyVersion: this.keyVersion,
      keyLength: this.encryptionKey.length * 8, // bits
      isInitialized: true
    };
  }
}