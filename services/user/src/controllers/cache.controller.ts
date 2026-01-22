import { Request, Response } from 'express';
import { Pool } from 'pg';
import { CachedUserService } from '../services/cached-user.service';
import { CachedDoctorService } from '../services/cached-doctor.service';

export class CacheController {
  private cachedUserService: CachedUserService;
  private cachedDoctorService: CachedDoctorService;

  constructor(pool: Pool) {
    this.cachedUserService = new CachedUserService(pool);
    this.cachedDoctorService = new CachedDoctorService(pool);
  }

  // Get cache health and metrics for user service
  getUserCacheHealth = async (req: Request, res: Response): Promise<void> => {
    try {
      const health = await this.cachedUserService.getCacheHealth();
      
      res.status(200).json({
        success: true,
        data: {
          service: 'user',
          cache: health,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('User cache health check error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get user cache health',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Get cache health and metrics for doctor service
  getDoctorCacheHealth = async (req: Request, res: Response): Promise<void> => {
    try {
      const health = await this.cachedDoctorService.getCacheHealth();
      
      res.status(200).json({
        success: true,
        data: {
          service: 'doctor',
          cache: health,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Doctor cache health check error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get doctor cache health',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Get combined cache health
  getCacheHealth = async (req: Request, res: Response): Promise<void> => {
    try {
      const [userHealth, doctorHealth] = await Promise.all([
        this.cachedUserService.getCacheHealth(),
        this.cachedDoctorService.getCacheHealth()
      ]);
      
      res.status(200).json({
        success: true,
        data: {
          user: userHealth,
          doctor: doctorHealth,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Cache health check error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get cache health',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Get detailed cache metrics
  getCacheMetrics = async (req: Request, res: Response): Promise<void> => {
    try {
      const userMetrics = this.cachedUserService.getCacheMetrics();
      const doctorMetrics = this.cachedDoctorService.getCacheMetrics();
      
      res.status(200).json({
        success: true,
        data: {
          user: userMetrics,
          doctor: doctorMetrics,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Cache metrics error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get cache metrics',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Clear all user caches
  clearUserCache = async (req: Request, res: Response): Promise<void> => {
    try {
      await this.cachedUserService.clearAllCaches();
      
      res.status(200).json({
        success: true,
        message: 'All user service caches cleared',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('User cache clear error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to clear user cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Clear all doctor caches
  clearDoctorCache = async (req: Request, res: Response): Promise<void> => {
    try {
      await this.cachedDoctorService.clearAllCaches();
      
      res.status(200).json({
        success: true,
        message: 'All doctor service caches cleared',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Doctor cache clear error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to clear doctor cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Clear all caches
  clearAllCaches = async (req: Request, res: Response): Promise<void> => {
    try {
      await Promise.all([
        this.cachedUserService.clearAllCaches(),
        this.cachedDoctorService.clearAllCaches()
      ]);
      
      res.status(200).json({
        success: true,
        message: 'All user service caches cleared',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Cache clear error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to clear caches',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Preload user cache
  preloadUserCache = async (req: Request, res: Response): Promise<void> => {
    try {
      await this.cachedUserService.preloadCache();
      
      res.status(200).json({
        success: true,
        message: 'User service cache preloaded successfully',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('User cache preload error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to preload user cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Preload doctor cache
  preloadDoctorCache = async (req: Request, res: Response): Promise<void> => {
    try {
      await this.cachedDoctorService.preloadCache();
      
      res.status(200).json({
        success: true,
        message: 'Doctor service cache preloaded successfully',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Doctor cache preload error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to preload doctor cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Preload all caches
  preloadAllCaches = async (req: Request, res: Response): Promise<void> => {
    try {
      await Promise.all([
        this.cachedUserService.preloadCache(),
        this.cachedDoctorService.preloadCache()
      ]);
      
      res.status(200).json({
        success: true,
        message: 'All user service caches preloaded successfully',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Cache preload error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to preload caches',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Warm cache for specific user
  warmUserCache = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      
      if (!userId) {
        res.status(400).json({
          success: false,
          error: 'User ID is required'
        });
        return;
      }

      await this.cachedUserService.warmUserCache(userId);
      
      res.status(200).json({
        success: true,
        message: `Cache warmed for user ${userId}`,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('User cache warming error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to warm user cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Warm cache for specific doctor
  warmDoctorCache = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      
      if (!userId) {
        res.status(400).json({
          success: false,
          error: 'User ID is required'
        });
        return;
      }

      await this.cachedDoctorService.warmDoctorCache(userId);
      
      res.status(200).json({
        success: true,
        message: `Cache warmed for doctor ${userId}`,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Doctor cache warming error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to warm doctor cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Invalidate cache for specific user
  invalidateUserCache = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      
      if (!userId) {
        res.status(400).json({
          success: false,
          error: 'User ID is required'
        });
        return;
      }

      await this.cachedUserService.invalidateUserCaches(userId);
      
      res.status(200).json({
        success: true,
        message: `Cache invalidated for user ${userId}`,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('User cache invalidation error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to invalidate user cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Invalidate cache for specific doctor
  invalidateDoctorCache = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      
      if (!userId) {
        res.status(400).json({
          success: false,
          error: 'User ID is required'
        });
        return;
      }

      await this.cachedDoctorService.invalidateDoctorCaches(userId);
      
      res.status(200).json({
        success: true,
        message: `Cache invalidated for doctor ${userId}`,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Doctor cache invalidation error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to invalidate doctor cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
}