import { Request, Response } from 'express';
import { CachedAvailabilityService } from '../services/cached-availability.service';
import { DatabaseConnection } from '@amrutam/utils';

export class CacheController {
  private cachedAvailabilityService: CachedAvailabilityService;

  constructor(db: DatabaseConnection) {
    this.cachedAvailabilityService = new CachedAvailabilityService(db);
  }

  // Get cache health and metrics
  getCacheHealth = async (req: Request, res: Response): Promise<void> => {
    try {
      const health = await this.cachedAvailabilityService.getCacheHealth();
      
      res.status(200).json({
        success: true,
        data: {
          service: 'booking',
          cache: health,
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
      const metrics = this.cachedAvailabilityService.getCacheMetrics();
      
      res.status(200).json({
        success: true,
        data: {
          service: 'booking',
          metrics,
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

  // Clear all caches
  clearCache = async (req: Request, res: Response): Promise<void> => {
    try {
      await this.cachedAvailabilityService.clearAllCaches();
      
      res.status(200).json({
        success: true,
        message: 'All booking service caches cleared',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Cache clear error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to clear cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Preload cache with frequently accessed data
  preloadCache = async (req: Request, res: Response): Promise<void> => {
    try {
      await this.cachedAvailabilityService.preloadCache();
      
      res.status(200).json({
        success: true,
        message: 'Booking service cache preloaded successfully',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Cache preload error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to preload cache',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  // Warm cache for specific doctor
  warmDoctorCache = async (req: Request, res: Response): Promise<void> => {
    try {
      const { doctorId } = req.params;
      const { days = 7 } = req.query;
      
      if (!doctorId) {
        res.status(400).json({
          success: false,
          error: 'Doctor ID is required'
        });
        return;
      }

      const startDate = new Date();
      const endDate = new Date(startDate.getTime() + Number(days) * 24 * 60 * 60 * 1000);
      
      await this.cachedAvailabilityService.warmDoctorAvailabilityCache(
        doctorId,
        startDate,
        endDate
      );
      
      res.status(200).json({
        success: true,
        message: `Cache warmed for doctor ${doctorId} for ${days} days`,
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

  // Invalidate cache for specific doctor
  invalidateDoctorCache = async (req: Request, res: Response): Promise<void> => {
    try {
      const { doctorId } = req.params;
      
      if (!doctorId) {
        res.status(400).json({
          success: false,
          error: 'Doctor ID is required'
        });
        return;
      }

      // This would call a method to invalidate doctor-specific caches
      // For now, we'll clear all caches as the method is private
      await this.cachedAvailabilityService.clearAllCaches();
      
      res.status(200).json({
        success: true,
        message: `Cache invalidated for doctor ${doctorId}`,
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