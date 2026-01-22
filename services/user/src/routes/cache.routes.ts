import { Router } from 'express';
import { Pool } from 'pg';
import { CacheController } from '../controllers/cache.controller';

export function createCacheRoutes(pool: Pool): Router {
  const router = Router();
  const cacheController = new CacheController(pool);

  // Combined cache health and monitoring endpoints
  router.get('/health', cacheController.getCacheHealth);
  router.get('/metrics', cacheController.getCacheMetrics);

  // Service-specific health endpoints
  router.get('/health/user', cacheController.getUserCacheHealth);
  router.get('/health/doctor', cacheController.getDoctorCacheHealth);

  // Cache management endpoints
  router.post('/clear', cacheController.clearAllCaches);
  router.post('/clear/user', cacheController.clearUserCache);
  router.post('/clear/doctor', cacheController.clearDoctorCache);

  router.post('/preload', cacheController.preloadAllCaches);
  router.post('/preload/user', cacheController.preloadUserCache);
  router.post('/preload/doctor', cacheController.preloadDoctorCache);

  // User-specific cache management
  router.post('/warm/user/:userId', cacheController.warmUserCache);
  router.delete('/user/:userId', cacheController.invalidateUserCache);

  // Doctor-specific cache management
  router.post('/warm/doctor/:userId', cacheController.warmDoctorCache);
  router.delete('/doctor/:userId', cacheController.invalidateDoctorCache);

  return router;
}