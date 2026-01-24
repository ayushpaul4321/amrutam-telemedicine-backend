"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CacheAsideService = exports.CacheService = void 0;
exports.getCacheService = getCacheService;
exports.initializeCache = initializeCache;
const redis_1 = require("redis");
const index_1 = require("./index");
class CacheService {
    constructor(options = {}) {
        this.options = options;
        this.isConnected = false;
        this.metrics = {
            hits: 0,
            misses: 0,
            sets: 0,
            deletes: 0,
            errors: 0
        };
        const config = index_1.ConfigHelper.getRedisConfig();
        this.client = (0, redis_1.createClient)({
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
    async connect() {
        if (!this.isConnected) {
            await this.client.connect();
        }
    }
    async disconnect() {
        if (this.isConnected) {
            await this.client.disconnect();
        }
    }
    getKey(key, prefix) {
        const keyPrefix = prefix || this.options.prefix || '';
        return keyPrefix ? `${keyPrefix}:${key}` : key;
    }
    async get(key, options = {}) {
        try {
            const fullKey = this.getKey(key, options.prefix);
            const value = await this.client.get(fullKey);
            if (value === null) {
                this.metrics.misses++;
                return null;
            }
            this.metrics.hits++;
            return JSON.parse(value);
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache get error:', error);
            return null;
        }
    }
    async set(key, value, options = {}) {
        try {
            const fullKey = this.getKey(key, options.prefix);
            const serializedValue = JSON.stringify(value);
            if (options.ttl) {
                await this.client.setEx(fullKey, options.ttl, serializedValue);
            }
            else {
                await this.client.set(fullKey, serializedValue);
            }
            this.metrics.sets++;
            return true;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache set error:', error);
            return false;
        }
    }
    async delete(key, options = {}) {
        try {
            const fullKey = this.getKey(key, options.prefix);
            const result = await this.client.del(fullKey);
            this.metrics.deletes++;
            return result > 0;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache delete error:', error);
            return false;
        }
    }
    async deletePattern(pattern, options = {}) {
        try {
            const fullPattern = this.getKey(pattern, options.prefix);
            const keys = await this.client.keys(fullPattern);
            if (keys.length === 0) {
                return 0;
            }
            const result = await this.client.del(keys);
            this.metrics.deletes += keys.length;
            return result;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache delete pattern error:', error);
            return 0;
        }
    }
    async exists(key, options = {}) {
        try {
            const fullKey = this.getKey(key, options.prefix);
            const result = await this.client.exists(fullKey);
            return result > 0;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache exists error:', error);
            return false;
        }
    }
    async expire(key, ttl, options = {}) {
        try {
            const fullKey = this.getKey(key, options.prefix);
            const result = await this.client.expire(fullKey, ttl);
            return result;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache expire error:', error);
            return false;
        }
    }
    async ttl(key, options = {}) {
        try {
            const fullKey = this.getKey(key, options.prefix);
            return await this.client.ttl(fullKey);
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache ttl error:', error);
            return -1;
        }
    }
    async mget(keys, options = {}) {
        try {
            const fullKeys = keys.map(key => this.getKey(key, options.prefix));
            const values = await this.client.mGet(fullKeys);
            return values.map(value => {
                if (value === null) {
                    this.metrics.misses++;
                    return null;
                }
                this.metrics.hits++;
                return JSON.parse(value);
            });
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache mget error:', error);
            return keys.map(() => null);
        }
    }
    async mset(keyValuePairs, options = {}) {
        try {
            const pipeline = this.client.multi();
            for (const { key, value, ttl } of keyValuePairs) {
                const fullKey = this.getKey(key, options.prefix);
                const serializedValue = JSON.stringify(value);
                if (ttl) {
                    pipeline.setEx(fullKey, ttl, serializedValue);
                }
                else {
                    pipeline.set(fullKey, serializedValue);
                }
            }
            await pipeline.exec();
            this.metrics.sets += keyValuePairs.length;
            return true;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache mset error:', error);
            return false;
        }
    }
    async increment(key, amount = 1, options = {}) {
        try {
            const fullKey = this.getKey(key, options.prefix);
            const result = await this.client.incrBy(fullKey, amount);
            if (options.ttl) {
                await this.client.expire(fullKey, options.ttl);
            }
            return result;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache increment error:', error);
            return 0;
        }
    }
    async decrement(key, amount = 1, options = {}) {
        try {
            const fullKey = this.getKey(key, options.prefix);
            const result = await this.client.decrBy(fullKey, amount);
            if (options.ttl) {
                await this.client.expire(fullKey, options.ttl);
            }
            return result;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache decrement error:', error);
            return 0;
        }
    }
    async flush() {
        try {
            await this.client.flushDb();
            return true;
        }
        catch (error) {
            this.metrics.errors++;
            console.error('Cache flush error:', error);
            return false;
        }
    }
    getMetrics() {
        return { ...this.metrics };
    }
    resetMetrics() {
        this.metrics = {
            hits: 0,
            misses: 0,
            sets: 0,
            deletes: 0,
            errors: 0
        };
    }
    getHitRate() {
        const total = this.metrics.hits + this.metrics.misses;
        return total > 0 ? this.metrics.hits / total : 0;
    }
    isHealthy() {
        return this.isConnected;
    }
    async ping() {
        try {
            const result = await this.client.ping();
            return result === 'PONG';
        }
        catch (error) {
            return false;
        }
    }
}
exports.CacheService = CacheService;
// Cache-aside pattern implementation
class CacheAsideService {
    constructor(cache, keyPrefix, defaultTtl = 300 // 5 minutes
    ) {
        this.cache = cache;
        this.keyPrefix = keyPrefix;
        this.defaultTtl = defaultTtl;
    }
    async getOrSet(key, fetchFunction, ttl = this.defaultTtl) {
        // Try to get from cache first
        const cached = await this.cache.get(key, { prefix: this.keyPrefix });
        if (cached !== null) {
            return cached;
        }
        // Cache miss - fetch from source
        const data = await fetchFunction();
        // Store in cache for next time
        await this.cache.set(key, data, { prefix: this.keyPrefix, ttl });
        return data;
    }
    async invalidate(key) {
        return await this.cache.delete(key, { prefix: this.keyPrefix });
    }
    async invalidatePattern(pattern) {
        return await this.cache.deletePattern(pattern, { prefix: this.keyPrefix });
    }
    async warmCache(key, data, ttl = this.defaultTtl) {
        return await this.cache.set(key, data, { prefix: this.keyPrefix, ttl });
    }
}
exports.CacheAsideService = CacheAsideService;
// Singleton instance for global use
let globalCacheService = null;
function getCacheService(options) {
    if (!globalCacheService) {
        globalCacheService = new CacheService(options);
    }
    return globalCacheService;
}
async function initializeCache(options) {
    const cacheService = getCacheService(options);
    await cacheService.connect();
    return cacheService;
}
//# sourceMappingURL=cache.js.map