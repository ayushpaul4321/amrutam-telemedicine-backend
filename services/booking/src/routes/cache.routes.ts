import { Router } from 'express';
import { CacheController } from '../controllers/cache.controller';
import { DatabaseConnection } from '@amrutam/utils';

export function createCacheRoutes(db: DatabaseConnection): Router {
  const router = Router();
  const cacheController = new CacheController(db);

  // Cache health and monitoring endpoints
  router.get('/health', cacheController.getCacheHealth);
  router.get('/metrics', cacheController.getCacheMetrics);

  // Cache management endpoints
  router.post('/clear', cacheController.clearCache);
  router.post('/preload', cacheController.preloadCache);

  // Doctor-specific cache management
  router.post('/warm/doctor/:doctorId', cacheController.warmDoctorCache);
  router.delete('/doctor/:doctorId', cacheController.invalidateDoctorCache);

  return router;
}