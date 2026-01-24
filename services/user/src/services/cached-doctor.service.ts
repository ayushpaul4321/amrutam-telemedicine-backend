import { Pool } from 'pg';
import { CacheService, CacheAsideService, getCacheService } from '@amrutam/utils';
import { DoctorService } from './doctor.service';
import { 
  DoctorProfile, 
  CreateDoctorProfileRequest, 
  UpdateDoctorProfileRequest, 
  DoctorSearchQuery 
} from '../types';

export class CachedDoctorService extends DoctorService {
  private cache: CacheService;
  private doctorCache: CacheAsideService<DoctorProfile>;
  private searchCache: CacheAsideService<{ doctors: DoctorProfile[]; total: number; pagination: any; filters: any }>;
  private statsCache: CacheAsideService<any>;
  private specializationCache: CacheAsideService<DoctorProfile[]>;

  // Cache TTL configurations (in seconds)
  private static readonly CACHE_TTL = {
    DOCTOR_PROFILE: 1800, // 30 minutes
    DOCTOR_SEARCH: 300, // 5 minutes
    DOCTOR_STATS: 3600, // 1 hour
    SPECIALIZATION: 1800, // 30 minutes
    TOP_RATED: 900, // 15 minutes
    VERIFICATION_QUEUE: 300, // 5 minutes
  };

  constructor(pool: Pool) {
    super(pool);
    this.cache = getCacheService({ prefix: 'doctor' });
    
    this.doctorCache = new CacheAsideService<DoctorProfile>(
      this.cache,
      'profile',
      CachedDoctorService.CACHE_TTL.DOCTOR_PROFILE
    );

    this.searchCache = new CacheAsideService<{ doctors: DoctorProfile[]; total: number; pagination: any; filters: any }>(
      this.cache,
      'search',
      CachedDoctorService.CACHE_TTL.DOCTOR_SEARCH
    );

    this.statsCache = new CacheAsideService<any>(
      this.cache,
      'stats',
      CachedDoctorService.CACHE_TTL.DOCTOR_STATS
    );

    this.specializationCache = new CacheAsideService<DoctorProfile[]>(
      this.cache,
      'specialization',
      CachedDoctorService.CACHE_TTL.SPECIALIZATION
    );
  }

  async initializeCache(): Promise<void> {
    await this.cache.connect();
  }

  private generateSearchKey(query: DoctorSearchQuery): string {
    const keyParts = [
      query.specialization || 'all',
      query.minExperience?.toString() || 'nomin',
      query.maxConsultationFee?.toString() || 'nomax',
      query.languages?.join(',') || 'nolang',
      query.rating?.toString() || 'norating',
      'noterm', // No searchTerm in DoctorSearchQuery
      query.sortBy || 'name',
      query.sortOrder || 'desc',
      `page-${query.page || 1}`,
      `limit-${query.limit || 20}`
    ];
    return keyParts.join(':');
  }

  async createDoctorProfile(doctorData: CreateDoctorProfileRequest): Promise<DoctorProfile> {
    const profile = await super.createDoctorProfile(doctorData);
    
    // Cache the new profile
    await this.doctorCache.warmCache(profile.userId, profile);
    
    // Invalidate related caches
    await this.invalidateSearchCaches();
    await this.statsCache.invalidatePattern('*');
    await this.specializationCache.invalidate(profile.specialization);
    
    return profile;
  }

  async getDoctorProfile(userId: string): Promise<DoctorProfile> {
    return await this.doctorCache.getOrSet(
      userId,
      () => super.getDoctorProfile(userId),
      CachedDoctorService.CACHE_TTL.DOCTOR_PROFILE
    );
  }

  async updateDoctorProfile(userId: string, profileData: UpdateDoctorProfileRequest): Promise<DoctorProfile> {
    // Get current profile to know which specialization cache to invalidate
    const currentProfile = await super.getDoctorProfile(userId);
    
    const updatedProfile = await super.updateDoctorProfile(userId, profileData);
    
    // Update cache
    await this.doctorCache.warmCache(userId, updatedProfile);
    
    // Invalidate related caches
    await this.invalidateSearchCaches();
    
    // Invalidate specialization caches if specialization changed
    if (currentProfile.specialization !== updatedProfile.specialization) {
      await this.specializationCache.invalidate(currentProfile.specialization);
      await this.specializationCache.invalidate(updatedProfile.specialization);
    } else {
      await this.specializationCache.invalidate(updatedProfile.specialization);
    }
    
    return updatedProfile;
  }

  async searchDoctors(query: DoctorSearchQuery): Promise<{ 
    doctors: DoctorProfile[]; 
    total: number; 
    pagination: any;
    filters: any;
  }> {
    const cacheKey = this.generateSearchKey(query);
    
    return await this.searchCache.getOrSet(
      cacheKey,
      () => super.searchDoctors(query),
      CachedDoctorService.CACHE_TTL.DOCTOR_SEARCH
    );
  }

  async getDoctorsBySpecialization(specialization: string): Promise<DoctorProfile[]> {
    return await this.specializationCache.getOrSet(
      specialization,
      () => super.getDoctorsBySpecialization(specialization),
      CachedDoctorService.CACHE_TTL.SPECIALIZATION
    );
  }

  async verifyDoctorLicense(
    userId: string, 
    verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED',
    notes?: string
  ): Promise<void> {
    await super.verifyDoctorLicense(userId, verificationStatus, notes);
    
    // Invalidate doctor cache
    await this.doctorCache.invalidate(userId);
    
    // Invalidate verification queue cache
    await this.searchCache.invalidate('verification-queue');
    
    // Invalidate search caches and stats
    await this.invalidateSearchCaches();
    await this.statsCache.invalidatePattern('*');
  }

  async getDoctorStats(): Promise<{
    totalDoctors: number;
    verifiedDoctors: number;
    pendingVerification: number;
    rejectedDoctors: number;
    doctorsBySpecialization: { [key: string]: number };
    averageExperience: number;
    averageConsultationFee: number;
  }> {
    return await this.statsCache.getOrSet(
      'doctor-stats',
      () => super.getDoctorStats(),
      CachedDoctorService.CACHE_TTL.DOCTOR_STATS
    );
  }

  async getTopRatedDoctors(limit: number = 10): Promise<DoctorProfile[]> {
    const cacheKey = `top-rated:${limit}`;
    
    return await this.searchCache.getOrSet(
      cacheKey,
      async () => {
        const doctors = await super.getTopRatedDoctors(limit);
        return { doctors, total: doctors.length, pagination: {}, filters: {} };
      },
      CachedDoctorService.CACHE_TTL.TOP_RATED
    ).then(result => result.doctors);
  }

  async getDoctorsRequiringVerification(): Promise<DoctorProfile[]> {
    return await this.searchCache.getOrSet(
      'verification-queue',
      async () => {
        const doctors = await super.getDoctorsRequiringVerification();
        return { doctors, total: doctors.length, pagination: {}, filters: {} };
      },
      CachedDoctorService.CACHE_TTL.VERIFICATION_QUEUE
    ).then(result => result.doctors);
  }

  // Cache invalidation methods
  private async invalidateSearchCaches(): Promise<void> {
    await this.searchCache.invalidatePattern('*');
  }

  async invalidateDoctorCaches(userId: string): Promise<void> {
    const profile = await super.getDoctorProfile(userId);
    
    await this.doctorCache.invalidate(userId);
    await this.specializationCache.invalidate(profile.specialization);
    await this.invalidateSearchCaches();
  }

  // Cache warming methods
  async warmDoctorCache(userId: string): Promise<void> {
    const profile = await super.getDoctorProfile(userId);
    await this.doctorCache.warmCache(userId, profile);
  }

  async warmPopularDoctorsCache(userIds: string[]): Promise<void> {
    const warmingPromises = userIds.map(userId => this.warmDoctorCache(userId));
    await Promise.all(warmingPromises);
  }

  async warmFrequentSearches(): Promise<void> {
    // Common search patterns that should be pre-cached
    const commonSearches: DoctorSearchQuery[] = [
      { page: 1, limit: 20, sortBy: 'rating', sortOrder: 'desc' }, // Top rated
      { page: 1, limit: 20, sortBy: 'name', sortOrder: 'desc' }, // Recent (changed from createdAt)
      { specialization: 'Cardiology', page: 1, limit: 20 },
      { specialization: 'Dermatology', page: 1, limit: 20 },
      { specialization: 'General Medicine', page: 1, limit: 20 },
    ];

    const warmingPromises = commonSearches.map(async (query) => {
      const cacheKey = this.generateSearchKey(query);
      const result = await super.searchDoctors(query);
      await this.searchCache.warmCache(cacheKey, result);
    });

    await Promise.all(warmingPromises);
  }

  async warmSpecializationCaches(): Promise<void> {
    const specializations = await super.getAvailableSpecializations();
    
    const warmingPromises = specializations.map(async (specialization) => {
      const doctors = await super.getDoctorsBySpecialization(specialization);
      await this.specializationCache.warmCache(specialization, doctors);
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
    await this.doctorCache.invalidatePattern('*');
    await this.searchCache.invalidatePattern('*');
    await this.statsCache.invalidatePattern('*');
    await this.specializationCache.invalidatePattern('*');
  }

  async preloadCache(): Promise<void> {
    // Warm stats cache
    await this.getDoctorStats();
    
    // Warm top rated doctors
    await this.getTopRatedDoctors();
    
    // Warm verification queue
    await this.getDoctorsRequiringVerification();
    
    // Warm frequent searches
    await this.warmFrequentSearches();
    
    // Warm specialization caches
    await this.warmSpecializationCaches();
    
    // Get popular doctors (this would typically come from analytics)
    const popularDoctorIds = await this.getPopularDoctorIds();
    await this.warmPopularDoctorsCache(popularDoctorIds);
  }

  private async getPopularDoctorIds(): Promise<string[]> {
    // This would typically query booking frequency or ratings
    // For now, return empty array - this can be implemented based on consultation frequency
    return [];
  }

  // Cache event handlers for external updates
  async handleDoctorUpdated(userId: string): Promise<void> {
    await this.invalidateDoctorCaches(userId);
  }

  async handleDoctorDeleted(userId: string): Promise<void> {
    await this.invalidateDoctorCaches(userId);
    await this.statsCache.invalidatePattern('*');
  }

  async handleBulkDoctorUpdate(): Promise<void> {
    await this.clearAllCaches();
  }

  async handleConsultationCompleted(doctorId: string): Promise<void> {
    // Invalidate doctor cache as stats might have changed
    await this.doctorCache.invalidate(doctorId);
    await this.statsCache.invalidatePattern('*');
    
    // Invalidate top rated cache as ratings might have changed
    await this.searchCache.invalidatePattern('top-rated:*');
  }
}