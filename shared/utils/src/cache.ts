import { createClient, RedisClientType } from 'redis';
import { ConfigHelper } from './index';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  prefix?: string; // Key prefix
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  errors: number;
}

export class CacheService {
  private client: RedisClientType;
  private isConnected: boolean = false;
  private metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    errors: 0
  };

  constructor(private options: { prefix?: string } = {}) {
    const config = ConfigHelper.getRedisConfig();
    
    this.client = createClient({
      socket: {
        host: config.host,
        port: config.port,
      },
      password: config.password,
      database: config.db,
    });

    this.client.on('error', (err) => {
      console.error('Redis Client Error:', err);
      this.metrics.errors++;
    });

    this.client.on('connect', () => {
      console.log('Redis Client Connected');
      this.isConnected = true;
    });

    this.client.on('disconnect', () => {
      console.log('Redis Client Disconnected');
      this.isConnected = false;
    });
  }

  async connect(): Promise<void> {
    if (!this.isConnected) {
      await this.client.connect();
    }
  }

  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.client.disconnect();
    }
  }

  private getKey(key: string, prefix?: string): string {
    const keyPrefix = prefix || this.options.prefix || '';
    return keyPrefix ? `${keyPrefix}:${key}` : key;
  }

  async get<T>(key: string, options: CacheOptions = {}): Promise<T | null> {
    try {
      const fullKey = this.getKey(key, options.prefix);
      const value = await this.client.get(fullKey);
      
      if (value === null) {
        this.metrics.misses++;
        return null;
      }

      this.metrics.hits++;
      return JSON.parse(value) as T;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache get error:', error);
      return null;
    }
  }

  async set<T>(key: string, value: T, options: CacheOptions = {}): Promise<boolean> {
    try {
      const fullKey = this.getKey(key, options.prefix);
      const serializedValue = JSON.stringify(value);
      
      if (options.ttl) {
        await this.client.setEx(fullKey, options.ttl, serializedValue);
      } else {
        await this.client.set(fullKey, serializedValue);
      }

      this.metrics.sets++;
      return true;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache set error:', error);
      return false;
    }
  }

  async delete(key: string, options: CacheOptions = {}): Promise<boolean> {
    try {
      const fullKey = this.getKey(key, options.prefix);
      const result = await this.client.del(fullKey);
      
      this.metrics.deletes++;
      return result > 0;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache delete error:', error);
      return false;
    }
  }

  async deletePattern(pattern: string, options: CacheOptions = {}): Promise<number> {
    try {
      const fullPattern = this.getKey(pattern, options.prefix);
      const keys = await this.client.keys(fullPattern);
      
      if (keys.length === 0) {
        return 0;
      }

      const result = await this.client.del(keys);
      this.metrics.deletes += keys.length;
      return result;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache delete pattern error:', error);
      return 0;
    }
  }

  async exists(key: string, options: CacheOptions = {}): Promise<boolean> {
    try {
      const fullKey = this.getKey(key, options.prefix);
      const result = await this.client.exists(fullKey);
      return result > 0;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache exists error:', error);
      return false;
    }
  }

  async expire(key: string, ttl: number, options: CacheOptions = {}): Promise<boolean> {
    try {
      const fullKey = this.getKey(key, options.prefix);
      const result = await this.client.expire(fullKey, ttl);
      return result;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache expire error:', error);
      return false;
    }
  }

  async ttl(key: string, options: CacheOptions = {}): Promise<number> {
    try {
      const fullKey = this.getKey(key, options.prefix);
      return await this.client.ttl(fullKey);
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache ttl error:', error);
      return -1;
    }
  }

  async mget<T>(keys: string[], options: CacheOptions = {}): Promise<(T | null)[]> {
    try {
      const fullKeys = keys.map(key => this.getKey(key, options.prefix));
      const values = await this.client.mGet(fullKeys);
      
      return values.map(value => {
        if (value === null) {
          this.metrics.misses++;
          return null;
        }
        this.metrics.hits++;
        return JSON.parse(value) as T;
      });
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache mget error:', error);
      return keys.map(() => null);
    }
  }

  async mset<T>(keyValuePairs: Array<{ key: string; value: T; ttl?: number }>, options: CacheOptions = {}): Promise<boolean> {
    try {
      const pipeline = this.client.multi();
      
      for (const { key, value, ttl } of keyValuePairs) {
        const fullKey = this.getKey(key, options.prefix);
        const serializedValue = JSON.stringify(value);
        
        if (ttl) {
          pipeline.setEx(fullKey, ttl, serializedValue);
        } else {
          pipeline.set(fullKey, serializedValue);
        }
      }

      await pipeline.exec();
      this.metrics.sets += keyValuePairs.length;
      return true;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache mset error:', error);
      return false;
    }
  }

  async increment(key: string, amount: number = 1, options: CacheOptions = {}): Promise<number> {
    try {
      const fullKey = this.getKey(key, options.prefix);
      const result = await this.client.incrBy(fullKey, amount);
      
      if (options.ttl) {
        await this.client.expire(fullKey, options.ttl);
      }
      
      return result;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache increment error:', error);
      return 0;
    }
  }

  async decrement(key: string, amount: number = 1, options: CacheOptions = {}): Promise<number> {
    try {
      const fullKey = this.getKey(key, options.prefix);
      const result = await this.client.decrBy(fullKey, amount);
      
      if (options.ttl) {
        await this.client.expire(fullKey, options.ttl);
      }
      
      return result;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache decrement error:', error);
      return 0;
    }
  }

  async flush(): Promise<boolean> {
    try {
      await this.client.flushDb();
      return true;
    } catch (error) {
      this.metrics.errors++;
      console.error('Cache flush error:', error);
      return false;
    }
  }

  getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }

  resetMetrics(): void {
    this.metrics = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      errors: 0
    };
  }

  getHitRate(): number {
    const total = this.metrics.hits + this.metrics.misses;
    return total > 0 ? this.metrics.hits / total : 0;
  }

  isHealthy(): boolean {
    return this.isConnected;
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      return false;
    }
  }
}

// Cache-aside pattern implementation
export class CacheAsideService<T> {
  constructor(
    private cache: CacheService,
    private keyPrefix: string,
    private defaultTtl: number = 300 // 5 minutes
  ) {}

  async getOrSet(
    key: string,
    fetchFunction: () => Promise<T>,
    ttl: number = this.defaultTtl
  ): Promise<T> {
    // Try to get from cache first
    const cached = await this.cache.get<T>(key, { prefix: this.keyPrefix });
    
    if (cached !== null) {
      return cached;
    }

    // Cache miss - fetch from source
    const data = await fetchFunction();
    
    // Store in cache for next time
    await this.cache.set(key, data, { prefix: this.keyPrefix, ttl });
    
    return data;
  }

  async invalidate(key: string): Promise<boolean> {
    return await this.cache.delete(key, { prefix: this.keyPrefix });
  }

  async invalidatePattern(pattern: string): Promise<number> {
    return await this.cache.deletePattern(pattern, { prefix: this.keyPrefix });
  }

  async warmCache(key: string, data: T, ttl: number = this.defaultTtl): Promise<boolean> {
    return await this.cache.set(key, data, { prefix: this.keyPrefix, ttl });
  }
}

// Singleton instance for global use
let globalCacheService: CacheService | null = null;

export function getCacheService(options?: { prefix?: string }): CacheService {
  if (!globalCacheService) {
    globalCacheService = new CacheService(options);
  }
  return globalCacheService;
}

export async function initializeCache(options?: { prefix?: string }): Promise<CacheService> {
  const cacheService = getCacheService(options);
  await cacheService.connect();
  return cacheService;
}