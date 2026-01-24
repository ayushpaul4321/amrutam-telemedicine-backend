export interface CacheOptions {
    ttl?: number;
    prefix?: string;
}
export interface CacheMetrics {
    hits: number;
    misses: number;
    sets: number;
    deletes: number;
    errors: number;
}
export declare class CacheService {
    private options;
    private client;
    private isConnected;
    private metrics;
    constructor(options?: {
        prefix?: string;
    });
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    private getKey;
    get<T>(key: string, options?: CacheOptions): Promise<T | null>;
    set<T>(key: string, value: T, options?: CacheOptions): Promise<boolean>;
    delete(key: string, options?: CacheOptions): Promise<boolean>;
    deletePattern(pattern: string, options?: CacheOptions): Promise<number>;
    exists(key: string, options?: CacheOptions): Promise<boolean>;
    expire(key: string, ttl: number, options?: CacheOptions): Promise<boolean>;
    ttl(key: string, options?: CacheOptions): Promise<number>;
    mget<T>(keys: string[], options?: CacheOptions): Promise<(T | null)[]>;
    mset<T>(keyValuePairs: Array<{
        key: string;
        value: T;
        ttl?: number;
    }>, options?: CacheOptions): Promise<boolean>;
    increment(key: string, amount?: number, options?: CacheOptions): Promise<number>;
    decrement(key: string, amount?: number, options?: CacheOptions): Promise<number>;
    flush(): Promise<boolean>;
    getMetrics(): CacheMetrics;
    resetMetrics(): void;
    getHitRate(): number;
    isHealthy(): boolean;
    ping(): Promise<boolean>;
}
export declare class CacheAsideService<T> {
    private cache;
    private keyPrefix;
    private defaultTtl;
    constructor(cache: CacheService, keyPrefix: string, defaultTtl?: number);
    getOrSet(key: string, fetchFunction: () => Promise<T>, ttl?: number): Promise<T>;
    invalidate(key: string): Promise<boolean>;
    invalidatePattern(pattern: string): Promise<number>;
    warmCache(key: string, data: T, ttl?: number): Promise<boolean>;
}
export declare function getCacheService(options?: {
    prefix?: string;
}): CacheService;
export declare function initializeCache(options?: {
    prefix?: string;
}): Promise<CacheService>;
//# sourceMappingURL=cache.d.ts.map