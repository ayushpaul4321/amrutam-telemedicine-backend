import { DatabaseConnection } from '@amrutam/utils';
import { AuditRepository } from '../repositories/audit.repository';
import { EncryptionService } from '../services/encryption.service';
import { AuditLogCreate } from '../types';

// Mock the database connection
jest.mock('@amrutam/utils');

describe('AuditRepository', () => {
  let mockDb: jest.Mocked<DatabaseConnection>;
  let encryptionService: EncryptionService;
  let auditRepository: AuditRepository;

  beforeEach(() => {
    mockDb = {
      query: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
      transaction: jest.fn()
    } as any;

    encryptionService = new EncryptionService('test-key');
    auditRepository = new AuditRepository(mockDb, encryptionService);
  });

  describe('create', () => {
    it('should create audit log with encrypted data', async () => {
      const auditLogData: AuditLogCreate = {
        actorId: 'user-123',
        action: 'CREATE_USER',
        resource: 'users',
        resourceId: 'user-456',
        newValues: { name: 'John Doe', email: 'john@example.com' },
        correlationId: 'corr-123',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0'
      };

      const mockResult = {
        rows: [{
          id: 'audit-123',
          actor_id: 'user-123',
          action: 'CREATE_USER',
          resource: 'users',
          resource_id: 'user-456',
          old_values_encrypted: null,
          old_values_iv: null,
          old_values_tag: null,
          new_values_encrypted: 'encrypted_data',
          new_values_iv: 'iv_value',
          new_values_tag: 'tag_value',
          ip_address: '192.168.1.1',
          user_agent: 'Mozilla/5.0',
          session_id: null,
          correlation_id: 'corr-123',
          event_id: null,
          encrypted: true,
          created_at: new Date()
        }]
      };

      mockDb.query.mockResolvedValue(mockResult);

      const result = await auditRepository.create(auditLogData);

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO audit_logs'),
        expect.arrayContaining([
          expect.any(String), // id
          'user-123', // actor_id
          'CREATE_USER', // action
          'users', // resource
          'user-456', // resource_id
          null, // old_values_encrypted
          null, // old_values_iv
          null, // old_values_tag
          expect.any(String), // new_values_encrypted
          expect.any(String), // new_values_iv
          expect.any(String), // new_values_tag
          '192.168.1.1', // ip_address
          'Mozilla/5.0', // user_agent
          null, // session_id
          'corr-123', // correlation_id
          null, // event_id
          true // encrypted
        ])
      );

      expect(result.id).toBe('audit-123');
      expect(result.actorId).toBe('user-123');
      expect(result.action).toBe('CREATE_USER');
    });
  });

  describe('findByQuery', () => {
    it('should build correct query with all parameters', async () => {
      const query = {
        actorId: 'user-123',
        action: 'CREATE_USER',
        resource: 'users',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31'),
        limit: 10,
        offset: 0
      };

      mockDb.query
        .mockResolvedValueOnce({ rows: [{ total: '5' }] }) // count query
        .mockResolvedValueOnce({ rows: [] }); // select query

      await auditRepository.findByQuery(query);

      expect(mockDb.query).toHaveBeenCalledTimes(2);
      
      // Check count query
      expect(mockDb.query).toHaveBeenNthCalledWith(1,
        expect.stringContaining('SELECT COUNT(*) as total FROM audit_logs WHERE'),
        expect.arrayContaining(['user-123', 'CREATE_USER', 'users', query.startDate, query.endDate])
      );

      // Check select query
      expect(mockDb.query).toHaveBeenNthCalledWith(2,
        expect.stringContaining('SELECT id, actor_id'),
        expect.arrayContaining(['user-123', 'CREATE_USER', 'users', query.startDate, query.endDate, 10, 0])
      );
    });

    it('should handle empty query parameters', async () => {
      const query = {};

      mockDb.query
        .mockResolvedValueOnce({ rows: [{ total: '0' }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await auditRepository.findByQuery(query);

      expect(result.total).toBe(0);
      expect(result.logs).toEqual([]);
      
      // Should not have WHERE clause for empty query
      expect(mockDb.query).toHaveBeenNthCalledWith(1,
        'SELECT COUNT(*) as total FROM audit_logs ',
        [50, 0] // only limit and offset
      );
    });
  });

  describe('findByCorrelationId', () => {
    it('should find audit logs by correlation ID', async () => {
      const correlationId = 'corr-123';
      const mockResult = {
        rows: [{
          id: 'audit-123',
          actor_id: 'user-123',
          action: 'CREATE_USER',
          resource: 'users',
          resource_id: 'user-456',
          old_values_encrypted: null,
          old_values_iv: null,
          old_values_tag: null,
          new_values_encrypted: null,
          new_values_iv: null,
          new_values_tag: null,
          ip_address: '192.168.1.1',
          user_agent: 'Mozilla/5.0',
          session_id: null,
          correlation_id: correlationId,
          event_id: null,
          encrypted: true,
          created_at: new Date()
        }]
      };

      mockDb.query.mockResolvedValue(mockResult);

      const result = await auditRepository.findByCorrelationId(correlationId);

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE correlation_id = $1'),
        [correlationId]
      );

      expect(result).toHaveLength(1);
      expect(result[0].correlationId).toBe(correlationId);
    });
  });
});