import { DatabaseConnection } from '@amrutam/utils';
import { CacheService, CacheAsideService, getCacheService } from '@amrutam/utils';
import { AvailabilitySlot } from '@amrutam/types';
import { AvailabilityService } from './availability.service';
import { 
  CreateAvailabilitySlotRequest, 
  UpdateAvailabilitySlotRequest, 
  AvailabilityQueryRequest,
  BookingStats
} from '../types';

export class CachedAvailabilityService extends AvailabilityService {
  private cache: CacheService;
  private availabilityCache: CacheAsideService<AvailabilitySlot[]>;
  private slotCache: CacheAsideService<AvailabilitySlot>;
  private statsCache: CacheAsideService<BookingStats>;

  // Cache TTL configurations (in seconds)
  private static readonly CACHE_TTL = {
    AVAILABILITY_SLOTS: 300, // 5 minutes
    SINGLE_SLOT: 600, // 10 minutes
    DOCTOR_AVAILABILITY: 300, // 5 minutes
    BOOKING_STATS: 1800, // 30 minutes
  };

  constructor(db: DatabaseConnection) {
    super(db);
    this.cache = getCacheService({ prefix: 'booking' });
    
    this.availabilityCache = new CacheAsideService<AvailabilitySlot[]>(
      this.cache,
      'availability',
      CachedAvailabilityService.CACHE_TTL.AVAILABILITY_SLOTS
    );

    this.slotCache = new CacheAsideService<AvailabilitySlot>(
      this.cache,
      'slot',
      CachedAvailabilityService.CACHE_TTL.SINGLE_SLOT
    );

    this.statsCache = new CacheAsideService<BookingStats>(
      this.cache,
      'stats',
      CachedAvailabilityService.CACHE_TTL.BOOKING_STATS
    );
  }

  async initializeCache(): Promise<void> {
    await this.cache.connect();
  }

  private generateAvailabilityKey(request: AvailabilityQueryRequest): string {
    const keyParts = [
      request.doctorId || 'all',
      request.specialization || 'all',
      request.startDate?.toISOString().split('T')[0] || 'nostart',
      request.endDate?.toISOString().split('T')[0] || 'noend',
      request.status || 'all',
      `page-${request.page || 1}`,
      `limit-${request.limit || 20}`
    ];
    return keyParts.join(':');
  }

  private generateDoctorAvailabilityKey(doctorId: string, startDate: Date, endDate: Date): string {
    return `doctor:${doctorId}:${startDate.toISOString().split('T')[0]}:${endDate.toISOString().split('T')[0]}`;
  }

  private generateStatsKey(doctorId?: string, startDate?: Date, endDate?: Date): string {
    const keyParts = [
      doctorId || 'all',
      startDate?.toISOString().split('T')[0] || 'nostart',
      endDate?.toISOString().split('T')[0] || 'noend'
    ];
    return keyParts.join(':');
  }

  async createAvailabilitySlot(request: CreateAvailabilitySlotRequest): Promise<AvailabilitySlot> {
    const slot = await super.createAvailabilitySlot(request);
    
    // Invalidate related caches
    await this.invalidateDoctorCaches(request.doctorId);
    await this.invalidateAvailabilityCaches();
    
    // Cache the new slot
    await this.slotCache.warmCache(slot.id, slot);
    
    return slot;
  }

  async getAvailabilitySlot(id: string): Promise<AvailabilitySlot | null> {
    return await this.slotCache.getOrSet(
      id,
      () => super.getAvailabilitySlot(id),
      CachedAvailabilityService.CACHE_TTL.SINGLE_SLOT
    );
  }

  async findAvailableSlots(request: AvailabilityQueryRequest): Promise<{
    slots: AvailabilitySlot[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const cacheKey = this.generateAvailabilityKey(request);
    
    const result = await this.availabilityCache.getOrSet(
      cacheKey,
      async () => {
        const data = await super.findAvailableSlots(request);
        return data.slots;
      },
      CachedAvailabilityService.CACHE_TTL.AVAILABILITY_SLOTS
    );

    // We need to get the full result for pagination info
    // For now, we'll call the parent method but this could be optimized
    const fullResult = await super.findAvailableSlots(request);
    
    return {
      slots: result,
      total: fullResult.total,
      page: fullResult.page,
      limit: fullResult.limit,
      totalPages: fullResult.totalPages
    };
  }

  async updateAvailabilitySlot(
    id: string, 
    request: UpdateAvailabilitySlotRequest
  ): Promise<AvailabilitySlot> {
    // Get the current slot to know which doctor's cache to invalidate
    const currentSlot = await super.getAvailabilitySlot(id);
    
    const updatedSlot = await super.updateAvailabilitySlot(id, request);
    
    // Invalidate caches
    if (currentSlot) {
      await this.invalidateDoctorCaches(currentSlot.doctorId);
    }
    await this.invalidateAvailabilityCaches();
    await this.slotCache.invalidate(id);
    
    // Cache the updated slot
    await this.slotCache.warmCache(id, updatedSlot);
    
    return updatedSlot;
  }

  async getDoctorAvailability(
    doctorId: string,
    startDate: Date,
    endDate: Date
  ): Promise<AvailabilitySlot[]> {
    const cacheKey = this.generateDoctorAvailabilityKey(doctorId, startDate, endDate);
    
    return await this.availabilityCache.getOrSet(
      cacheKey,
      () => super.getDoctorAvailability(doctorId, startDate, endDate),
      CachedAvailabilityService.CACHE_TTL.DOCTOR_AVAILABILITY
    );
  }

  async getBookingStats(
    doctorId?: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<BookingStats> {
    const cacheKey = this.generateStatsKey(doctorId, startDate, endDate);
    
    return await this.statsCache.getOrSet(
      cacheKey,
      () => super.getBookingStats(doctorId, startDate, endDate),
      CachedAvailabilityService.CACHE_TTL.BOOKING_STATS
    );
  }

  async deleteAvailabilitySlot(id: string): Promise<boolean> {
    // Get the slot to know which doctor's cache to invalidate
    const slot = await super.getAvailabilitySlot(id);
    
    const deleted = await super.deleteAvailabilitySlot(id);
    
    if (deleted && slot) {
      // Invalidate caches
      await this.invalidateDoctorCaches(slot.doctorId);
      await this.invalidateAvailabilityCaches();
      await this.slotCache.invalidate(id);
    }
    
    return deleted;
  }

  async bulkCreateAvailabilitySlots(
    requests: CreateAvailabilitySlotRequest[]
  ): Promise<AvailabilitySlot[]> {
    const slots = await super.bulkCreateAvailabilitySlots(requests);
    
    // Get unique doctor IDs
    const doctorIds = [...new Set(requests.map(req => req.doctorId))];
    
    // Invalidate caches for all affected doctors
    for (const doctorId of doctorIds) {
      await this.invalidateDoctorCaches(doctorId);
    }
    await this.invalidateAvailabilityCaches();
    
    // Cache the new slots
    for (const slot of slots) {
      await this.slotCache.warmCache(slot.id, slot);
    }
    
    return slots;
  }

  // Cache invalidation methods
  private async invalidateDoctorCaches(doctorId: string): Promise<void> {
    // Invalidate doctor-specific availability caches
    await this.availabilityCache.invalidatePattern(`doctor:${doctorId}:*`);
    
    // Invalidate general availability caches that might include this doctor
    await this.availabilityCache.invalidatePattern('all:*');
    
    // Invalidate stats caches
    await this.statsCache.invalidatePattern(`${doctorId}:*`);
    await this.statsCache.invalidatePattern('all:*');
  }

  private async invalidateAvailabilityCaches(): Promise<void> {
    // Invalidate all availability query caches
    await this.availabilityCache.invalidatePattern('*');
  }

  // Cache warming methods
  async warmDoctorAvailabilityCache(
    doctorId: string,
    startDate: Date,
    endDate: Date
  ): Promise<void> {
    const availability = await super.getDoctorAvailability(doctorId, startDate, endDate);
    const cacheKey = this.generateDoctorAvailabilityKey(doctorId, startDate, endDate);
    await this.availabilityCache.warmCache(cacheKey, availability);
  }

  async warmPopularDoctorsCache(doctorIds: string[]): Promise<void> {
    const today = new Date();
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    // Warm cache for next week's availability for popular doctors
    const warmingPromises = doctorIds.map(doctorId =>
      this.warmDoctorAvailabilityCache(doctorId, today, nextWeek)
    );
    
    await Promise.all(warmingPromises);
  }

  async warmFrequentlyAccessedSlots(slotIds: string[]): Promise<void> {
    const warmingPromises = slotIds.map(async (slotId) => {
      const slot = await super.getAvailabilitySlot(slotId);
      if (slot) {
        await this.slotCache.warmCache(slotId, slot);
      }
    });
    
    await Promise.all(warmingPromises);
  }

  // Cache monitoring methods
  getCacheMetrics() {
    return {
      cache: this.cache.getMetrics(),
      hitRate: this.cache.getHitRate(),
      isHealthy: this.cache.isHealthy()
    };
  }

  async getCacheHealth(): Promise<{
    connected: boolean;
    ping: boolean;
    metrics: any;
  }> {
    return {
      connected: this.cache.isHealthy(),
      ping: await this.cache.ping(),
      metrics: this.getCacheMetrics()
    };
  }

  // Manual cache management
  async clearAllCaches(): Promise<void> {
    await this.availabilityCache.invalidatePattern('*');
    await this.slotCache.invalidatePattern('*');
    await this.statsCache.invalidatePattern('*');
  }

  async preloadCache(): Promise<void> {
    // Get popular doctors (this would typically come from analytics)
    const popularDoctorIds = await this.getPopularDoctorIds();
    
    // Warm cache for popular doctors
    await this.warmPopularDoctorsCache(popularDoctorIds);
    
    // Warm frequently accessed slots
    const frequentSlotIds = await this.getFrequentlyAccessedSlotIds();
    await this.warmFrequentlyAccessedSlots(frequentSlotIds);
  }

  private async getPopularDoctorIds(): Promise<string[]> {
    // This would typically query analytics data
    // For now, return empty array - this can be implemented based on booking frequency
    return [];
  }

  private async getFrequentlyAccessedSlotIds(): Promise<string[]> {
    // This would typically query access logs or analytics
    // For now, return empty array - this can be implemented based on access patterns
    return [];
  }
}