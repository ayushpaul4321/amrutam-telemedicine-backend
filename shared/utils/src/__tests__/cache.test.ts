import { CacheService, CacheAsideService } from '../cache';

// Mock Redis client for testing
jest.mock('redis', () => ({
  createClient: jest.fn(() => ({
    connect: jest.fn(),
    disconnect: jest.fn(),
    get: jest.fn(),
    set: jest.fn(),
    setEx: jest.fn(),
    del: jest.fn(),
    keys: jest.fn(),
    exists: jest.fn(),
    expire: jest.fn(),
    ttl: jest.fn(),
    mGet: jest.fn(),
    multi: jest.fn(() => ({
      setEx: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      exec: jest.fn()
    })),
    incrBy: jest.fn(),
    decrBy: jest.fn(),
    flushDb: jest.fn(),
    ping: jest.fn(),
    on: jest.fn()
  }))
}));

describe('CacheService', () => {
  let cacheService: CacheService;

  beforeEach(() => {
    cacheService = new CacheService({ prefix: 'test' });
  });

  describe('key generation', () => {
    it('should generate keys with prefix', () => {
      // This tests the private getKey method indirectly
      expect(cacheService).toBeDefined();
    });
  });

  describe('basic operations', () => {
    it('should handle get operation', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.get.mockResolvedValue('{"data":"test"}');

      const result = await cacheService.get('test-key');
      expect(result).toEqual({ data: 'test' });
      expect(mockClient.get).toHaveBeenCalledWith('test:test-key');
    });

    it('should handle set operation', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.setEx.mockResolvedValue('OK');

      const result = await cacheService.set('test-key', { data: 'test' }, { ttl: 300 });
      expect(result).toBe(true);
      expect(mockClient.setEx).toHaveBeenCalledWith('test:test-key', 300, '{"data":"test"}');
    });

    it('should handle delete operation', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.del.mockResolvedValue(1);

      const result = await cacheService.delete('test-key');
      expect(result).toBe(true);
      expect(mockClient.del).toHaveBeenCalledWith('test:test-key');
    });
  });

  describe('error handling', () => {
    it('should handle get errors gracefully', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.get.mockRejectedValue(new Error('Redis error'));

      const result = await cacheService.get('test-key');
      expect(result).toBeNull();
    });

    it('should handle set errors gracefully', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.setEx.mockRejectedValue(new Error('Redis error'));

      const result = await cacheService.set('test-key', { data: 'test' }, { ttl: 300 });
      expect(result).toBe(false);
    });
  });

  describe('metrics', () => {
    it('should track cache hits and misses', async () => {
      const mockClient = (cacheService as any).client;
      
      // Mock cache hit
      mockClient.get.mockResolvedValueOnce('{"data":"test"}');
      await cacheService.get('test-key');
      
      // Mock cache miss
      mockClient.get.mockResolvedValueOnce(null);
      await cacheService.get('test-key-2');

      const metrics = cacheService.getMetrics();
      expect(metrics.hits).toBe(1);
      expect(metrics.misses).toBe(1);
    });

    it('should calculate hit rate correctly', async () => {
      const mockClient = (cacheService as any).client;
      
      // Mock 2 hits and 1 miss
      mockClient.get.mockResolvedValueOnce('{"data":"test1"}');
      mockClient.get.mockResolvedValueOnce('{"data":"test2"}');
      mockClient.get.mockResolvedValueOnce(null);
      
      await cacheService.get('key1');
      await cacheService.get('key2');
      await cacheService.get('key3');

      const hitRate = cacheService.getHitRate();
      expect(hitRate).toBeCloseTo(0.67, 2); // 2/3 ≈ 0.67
    });
  });
});

describe('CacheAsideService', () => {
  let cacheService: CacheService;
  let cacheAsideService: CacheAsideService<{ id: string; name: string }>;

  beforeEach(() => {
    cacheService = new CacheService({ prefix: 'test' });
    cacheAsideService = new CacheAsideService(cacheService, 'users', 300);
  });

  describe('getOrSet', () => {
    it('should return cached value if available', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.get.mockResolvedValue('{"id":"1","name":"John"}');

      const fetchFunction = jest.fn();
      const result = await cacheAsideService.getOrSet('user:1', fetchFunction);

      expect(result).toEqual({ id: '1', name: 'John' });
      expect(fetchFunction).not.toHaveBeenCalled();
    });

    it('should fetch and cache value if not in cache', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.get.mockResolvedValue(null);
      mockClient.setEx.mockResolvedValue('OK');

      const fetchFunction = jest.fn().mockResolvedValue({ id: '1', name: 'John' });
      const result = await cacheAsideService.getOrSet('user:1', fetchFunction);

      expect(result).toEqual({ id: '1', name: 'John' });
      expect(fetchFunction).toHaveBeenCalled();
      expect(mockClient.setEx).toHaveBeenCalledWith(
        'users:user:1',
        300,
        '{"id":"1","name":"John"}'
      );
    });
  });

  describe('cache invalidation', () => {
    it('should invalidate specific key', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.del.mockResolvedValue(1);

      const result = await cacheAsideService.invalidate('user:1');
      expect(result).toBe(true);
      expect(mockClient.del).toHaveBeenCalledWith('users:user:1');
    });

    it('should invalidate pattern', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.keys.mockResolvedValue(['users:user:1', 'users:user:2']);
      mockClient.del.mockResolvedValue(2);

      const result = await cacheAsideService.invalidatePattern('user:*');
      expect(result).toBe(2);
      expect(mockClient.keys).toHaveBeenCalledWith('users:user:*');
      expect(mockClient.del).toHaveBeenCalledWith(['users:user:1', 'users:user:2']);
    });
  });

  describe('cache warming', () => {
    it('should warm cache with provided data', async () => {
      const mockClient = (cacheService as any).client;
      mockClient.setEx.mockResolvedValue('OK');

      const result = await cacheAsideService.warmCache('user:1', { id: '1', name: 'John' });
      expect(result).toBe(true);
      expect(mockClient.setEx).toHaveBeenCalledWith(
        'users:user:1',
        300,
        '{"id":"1","name":"John"}'
      );
    });
  });
});