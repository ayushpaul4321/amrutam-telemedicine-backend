import { EncryptionService } from '../services/encryption.service';

describe('EncryptionService', () => {
  let encryptionService: EncryptionService;

  beforeEach(() => {
    encryptionService = new EncryptionService('test-encryption-key-for-testing');
  });

  describe('encrypt and decrypt', () => {
    it('should encrypt and decrypt text correctly', () => {
      const originalText = 'This is sensitive audit data';
      
      const encrypted = encryptionService.encrypt(originalText);
      expect(encrypted.encrypted).toBeDefined();
      expect(encrypted.iv).toBeDefined();
      expect(encrypted.tag).toBeDefined();
      expect(encrypted.encrypted).not.toBe(originalText);

      const decrypted = encryptionService.decrypt(encrypted);
      expect(decrypted).toBe(originalText);
    });

    it('should encrypt and decrypt objects correctly', () => {
      const originalObject = {
        userId: '123',
        action: 'CREATE_USER',
        data: { name: 'John Doe', email: 'john@example.com' }
      };

      const encrypted = encryptionService.encryptObject(originalObject);
      expect(encrypted.encrypted).toBeDefined();
      expect(encrypted.iv).toBeDefined();
      expect(encrypted.tag).toBeDefined();

      const decrypted = encryptionService.decryptObject(encrypted);
      expect(decrypted).toEqual(originalObject);
    });

    it('should produce different encrypted values for same input', () => {
      const text = 'Same input text';
      
      const encrypted1 = encryptionService.encrypt(text);
      const encrypted2 = encryptionService.encrypt(text);

      // Different IVs should produce different encrypted values
      expect(encrypted1.encrypted).not.toBe(encrypted2.encrypted);
      expect(encrypted1.iv).not.toBe(encrypted2.iv);

      // But both should decrypt to the same original text
      expect(encryptionService.decrypt(encrypted1)).toBe(text);
      expect(encryptionService.decrypt(encrypted2)).toBe(text);
    });

    it('should fail to decrypt with wrong tag', () => {
      const originalText = 'Test data';
      const encrypted = encryptionService.encrypt(originalText);
      
      // Corrupt the tag
      const corruptedData = {
        ...encrypted,
        tag: 'corrupted_tag_value'
      };

      expect(() => {
        encryptionService.decrypt(corruptedData);
      }).toThrow();
    });
  });
});