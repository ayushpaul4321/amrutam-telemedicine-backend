import crypto from 'crypto';

export class EncryptionService {
  private algorithm = 'aes-256-cbc';
  private key: Buffer;

  constructor(encryptionKey: string) {
    // Ensure key is 32 bytes for AES-256
    this.key = crypto.scryptSync(encryptionKey, 'salt', 32);
  }

  encrypt(text: string): { encrypted: string; iv: string; tag: string } {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    // For CBC mode, we don't have auth tag, so we'll use a hash for integrity
    const hash = crypto.createHash('sha256');
    hash.update(text + iv.toString('hex'));
    const tag = hash.digest('hex').substring(0, 32);

    return {
      encrypted,
      iv: iv.toString('hex'),
      tag
    };
  }

  decrypt(encryptedData: { encrypted: string; iv: string; tag: string }): string {
    const iv = Buffer.from(encryptedData.iv, 'hex');
    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);

    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    // Verify integrity using the tag
    const hash = crypto.createHash('sha256');
    hash.update(decrypted + encryptedData.iv);
    const expectedTag = hash.digest('hex').substring(0, 32);
    
    if (expectedTag !== encryptedData.tag) {
      throw new Error('Data integrity check failed');
    }

    return decrypted;
  }

  encryptObject(obj: any): { encrypted: string; iv: string; tag: string } {
    const jsonString = JSON.stringify(obj);
    return this.encrypt(jsonString);
  }

  decryptObject(encryptedData: { encrypted: string; iv: string; tag: string }): any {
    const decryptedString = this.decrypt(encryptedData);
    return JSON.parse(decryptedString);
  }
}