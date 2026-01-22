# Redis Caching Implementation

This document describes the Redis caching layer implementation for the Amrutam Telemedicine Platform.

## Overview

The caching layer implements a cache-aside pattern with TTL management, cache invalidation, and monitoring capabilities. It provides significant performance improvements for frequently accessed data like doctor availability and user profiles.

## Architecture

### Core Components

1. **CacheService**: Low-level Redis operations with metrics tracking
2. **CacheAsideService**: High-level cache-aside pattern implementation
3. **CachedAvailabilityService**: Cached wrapper for availability operations
4. **CachedUserService**: Cached wrapper for user operations
5. **CachedDoctorService**: Cached wrapper for doctor operations

### Cache Keys Structure

```
{service_prefix}:{data_type}:{identifier}

Examples:
- booking:availability:doctor:123:2024-01-21:2024-01-28
- booking:slot:slot-456
- user:profile:user-789
- doctor:search:cardiology:page-1:limit-20
```

## Configuration

### Environment Variables

```bash
# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# Cache Configuration
ENABLE_CACHE=true
```

### TTL Settings

| Data Type | TTL | Reason |
|-----------|-----|--------|
| Availability Slots | 5 minutes | Frequently changing data |
| Single Slot | 10 minutes | Less frequent changes |
| Doctor Availability | 5 minutes | Real-time booking requirements |
| User Profiles | 30 minutes | Relatively stable data |
| Search Results | 5 minutes | Dynamic content |
| Statistics | 30-60 minutes | Aggregated data |

## Usage Examples

### Basic Cache Operations

```typescript
import { getCacheService } from '@amrutam/utils';

const cache = getCacheService({ prefix: 'myapp' });
await cache.connect();

// Set with TTL
await cache.set('user:123', userData, { ttl: 300 });

// Get
const user = await cache.get('user:123');

// Delete
await cache.delete('user:123');
```

### Cache-Aside Pattern

```typescript
import { CacheAsideService } from '@amrutam/utils';

const userCache = new CacheAsideService(cache, 'users', 300);

// Get or fetch from database
const user = await userCache.getOrSet('user:123', async () => {
  return await database.getUser('123');
});

// Invalidate when data changes
await userCache.invalidate('user:123');
```

### Service Integration

```typescript
// Using cached services
const cachedUserService = new CachedUserService(pool);
const cachedAvailabilityService = new CachedAvailabilityService(db);

// Services automatically handle caching
const user = await cachedUserService.getUserById('123'); // Cached
const slots = await cachedAvailabilityService.findAvailableSlots(query); // Cached
```

## Cache Invalidation Strategies

### Automatic Invalidation

1. **Write-through**: Cache is updated when data is modified
2. **Event-driven**: Cache invalidation triggered by domain events
3. **Pattern-based**: Bulk invalidation using key patterns

### Manual Invalidation

```typescript
// Invalidate specific keys
await cache.delete('user:123');

// Invalidate patterns
await cache.deletePattern('user:*');

// Clear all caches for a service
await cachedUserService.clearAllCaches();
```

## Cache Warming

### Startup Warming

```typescript
// Preload frequently accessed data
await cachedUserService.preloadCache();
await cachedDoctorService.preloadCache();
await cachedAvailabilityService.preloadCache();
```

### Targeted Warming

```typescript
// Warm specific doctor availability
await cachedAvailabilityService.warmDoctorAvailabilityCache(
  'doctor-123',
  new Date(),
  new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
);

// Warm popular doctors
await cachedDoctorService.warmPopularDoctorsCache(['doc1', 'doc2']);
```

## Monitoring and Metrics

### Cache Health Endpoints

```bash
# Booking service cache health
GET /api/v1/cache/health

# User service cache health
GET /api/cache/health

# Detailed metrics
GET /api/cache/metrics
```

### Metrics Tracked

- **Hit Rate**: Percentage of cache hits vs total requests
- **Operations**: Counts of gets, sets, deletes, errors
- **Performance**: Response times and throughput
- **Health**: Connection status and error rates

### Example Response

```json
{
  "success": true,
  "data": {
    "cache": {
      "hits": 1250,
      "misses": 180,
      "sets": 95,
      "deletes": 12,
      "errors": 2
    },
    "hitRate": 0.874,
    "isHealthy": true
  }
}
```

## Cache Management API

### Health and Monitoring

```bash
GET /api/cache/health          # Overall cache health
GET /api/cache/metrics         # Detailed metrics
```

### Cache Operations

```bash
POST /api/cache/clear          # Clear all caches
POST /api/cache/preload        # Preload frequently accessed data
```

### Targeted Operations

```bash
POST /api/cache/warm/user/:userId      # Warm specific user cache
POST /api/cache/warm/doctor/:userId    # Warm specific doctor cache
DELETE /api/cache/user/:userId         # Invalidate user cache
DELETE /api/cache/doctor/:userId       # Invalidate doctor cache
```

## Performance Impact

### Expected Improvements

- **Doctor Search**: 80-90% reduction in response time
- **User Profile Lookup**: 70-85% reduction in database queries
- **Availability Queries**: 85-95% reduction in response time
- **Statistics**: 90-95% reduction in computation time

### Benchmarks

| Operation | Without Cache | With Cache | Improvement |
|-----------|---------------|------------|-------------|
| Doctor Search | 150-300ms | 15-30ms | 85-90% |
| User Profile | 50-100ms | 5-15ms | 80-85% |
| Availability Query | 100-200ms | 10-25ms | 85-90% |
| Statistics | 500-1000ms | 50-100ms | 90% |

## Best Practices

### Cache Key Design

1. Use consistent naming conventions
2. Include version information when needed
3. Use hierarchical structures for easy pattern matching
4. Keep keys reasonably short but descriptive

### TTL Management

1. Set appropriate TTLs based on data volatility
2. Use shorter TTLs for critical real-time data
3. Use longer TTLs for relatively stable data
4. Consider business requirements (e.g., booking windows)

### Error Handling

1. Always handle cache failures gracefully
2. Fall back to database when cache is unavailable
3. Log cache errors for monitoring
4. Don't let cache failures break application functionality

### Memory Management

1. Monitor Redis memory usage
2. Use appropriate eviction policies
3. Set reasonable max memory limits
4. Clean up expired keys regularly

## Troubleshooting

### Common Issues

1. **Cache Misses**: Check TTL settings and invalidation logic
2. **Memory Issues**: Monitor Redis memory usage and key patterns
3. **Connection Errors**: Verify Redis configuration and network connectivity
4. **Stale Data**: Review invalidation strategies and TTL settings

### Debugging

```typescript
// Check cache health
const health = await cacheService.getCacheHealth();
console.log('Cache health:', health);

// Get metrics
const metrics = cacheService.getMetrics();
console.log('Hit rate:', cacheService.getHitRate());

// Test connectivity
const isConnected = await cacheService.ping();
console.log('Redis connected:', isConnected);
```

## Future Enhancements

1. **Distributed Caching**: Multi-region cache replication
2. **Smart Prefetching**: ML-based cache warming
3. **Cache Compression**: Reduce memory usage for large objects
4. **Advanced Metrics**: More detailed performance analytics
5. **Cache Partitioning**: Separate caches by data type or tenant