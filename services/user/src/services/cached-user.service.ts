import { Pool } from 'pg';
import { User } from '@amrutam/types';
import { CacheService, CacheAsideService, getCacheService } from '@amrutam/utils';
import { UserService } from './user.service';
import { 
  UserProfile, 
  CreateUserRequest, 
  UpdateUserProfileRequest, 
  UserSearchQuery 
} from '../types';

export class CachedUserService extends UserService {
  private cache: CacheService;
  private userCache: CacheAsideService<User>;
  private profileCache: CacheAsideService<UserProfile>;
  private searchCache: CacheAsideService<{ users: UserProfile[]; total: number; pagination: any }>;
  private statsCache: CacheAsideService<any>;

  // Cache TTL configurations (in seconds)
  private static readonly CACHE_TTL = {
    USER: 1800, // 30 minutes
    USER_PROFILE: 1800, // 30 minutes
    USER_SEARCH: 300, // 5 minutes
    USER_STATS: 3600, // 1 hour
    USER_BY_EMAIL: 900, // 15 minutes
  };

  constructor(pool: Pool) {
    super(pool);
    this.cache = getCacheService({ prefix: 'user' });
    
    this.userCache = new CacheAsideService<User>(
      this.cache,
      'user',
      CachedUserService.CACHE_TTL.USER
    );

    this.profileCache = new CacheAsideService<UserProfile>(
      this.cache,
      'profile',
      CachedUserService.CACHE_TTL.USER_PROFILE
    );

    this.searchCache = new CacheAsideService<{ users: UserProfile[]; total: number; pagination: any }>(
      this.cache,
      'search',
      CachedUserService.CACHE_TTL.USER_SEARCH
    );

    this.statsCache = new CacheAsideService<any>(
      this.cache,
      'stats',
      CachedUserService.CACHE_TTL.USER_STATS
    );
  }

  async initializeCache(): Promise<void> {
    await this.cache.connect();
  }

  private generateSearchKey(query: UserSearchQuery): string {
    const keyParts = [
      query.role || 'all',
      query.searchTerm || 'noterm',
      query.sortBy || 'createdAt',
      query.sortOrder || 'desc',
      `page-${query.page || 1}`,
      `limit-${query.limit || 20}`
    ];
    return keyParts.join(':');
  }

  async createUser(userData: CreateUserRequest): Promise<User> {
    const user = await super.createUser(userData);
    
    // Cache the new user
    await this.userCache.warmCache(user.id, user);
    
    // Invalidate search caches and stats
    await this.invalidateSearchCaches();
    await this.statsCache.invalidatePattern('*');
    
    return user;
  }

  async getUserById(userId: string): Promise<User> {
    return await this.userCache.getOrSet(
      userId,
      () => super.getUserById(userId),
      CachedUserService.CACHE_TTL.USER
    );
  }

  async getUserByEmail(email: string): Promise<User> {
    const cacheKey = `email:${email}`;
    
    return await this.userCache.getOrSet(
      cacheKey,
      () => super.getUserByEmail(email),
      CachedUserService.CACHE_TTL.USER_BY_EMAIL
    );
  }

  async getUserProfile(userId: string): Promise<UserProfile> {
    return await this.profileCache.getOrSet(
      userId,
      () => super.getUserProfile(userId),
      CachedUserService.CACHE_TTL.USER_PROFILE
    );
  }

  async updateUserProfile(userId: string, profileData: UpdateUserProfileRequest): Promise<UserProfile> {
    const updatedProfile = await super.updateUserProfile(userId, profileData);
    
    // Update caches
    await this.profileCache.warmCache(userId, updatedProfile);
    
    // Invalidate user cache since profile data might affect user data
    await this.userCache.invalidate(userId);
    
    // Invalidate search caches
    await this.invalidateSearchCaches();
    
    return updatedProfile;
  }

  async searchUsers(query: UserSearchQuery): Promise<{ users: UserProfile[]; total: number; pagination: any }> {
    const cacheKey = this.generateSearchKey(query);
    
    return await this.searchCache.getOrSet(
      cacheKey,
      () => super.searchUsers(query),
      CachedUserService.CACHE_TTL.USER_SEARCH
    );
  }

  async deleteUser(userId: string): Promise<void> {
    // Get user data before deletion for cache invalidation
    const user = await super.getUserById(userId);
    
    await super.deleteUser(userId);
    
    // Invalidate all related caches
    await this.userCache.invalidate(userId);
    await this.profileCache.invalidate(userId);
    
    if (user.email) {
      await this.userCache.invalidate(`email:${user.email}`);
    }
    
    // Invalidate search caches and stats
    await this.invalidateSearchCaches();
    await this.statsCache.invalidatePattern('*');
  }

  async getUserStats(): Promise<{
    totalUsers: number;
    totalPatients: number;
    totalDoctors: number;
    totalAdmins: number;
    recentRegistrations: number;
  }> {
    return await this.statsCache.getOrSet(
      'user-stats',
      () => super.getUserStats(),
      CachedUserService.CACHE_TTL.USER_STATS
    );
  }

  async getUsersByRole(role: User['role']): Promise<UserProfile[]> {
    const cacheKey = `role:${role}`;
    
    return await this.searchCache.getOrSet(
      cacheKey,
      async () => {
        const users = await super.getUsersByRole(role);
        return { users, total: users.length, pagination: {} };
      },
      CachedUserService.CACHE_TTL.USER_SEARCH
    ).then(result => result.users);
  }

  // Cache invalidation methods
  private async invalidateSearchCaches(): Promise<void> {
    await this.searchCache.invalidatePattern('*');
  }

  async invalidateUserCaches(userId: string): Promise<void> {
    await this.userCache.invalidate(userId);
    await this.profileCache.invalidate(userId);
    
    // Also invalidate search caches as they might contain this user
    await this.invalidateSearchCaches();
  }

  // Cache warming methods
  async warmUserCache(userId: string): Promise<void> {
    const user = await super.getUserById(userId);
    await this.userCache.warmCache(userId, user);
    
    const profile = await super.getUserProfile(userId);
    await this.profileCache.warmCache(userId, profile);
  }

  async warmPopularUsersCache(userIds: string[]): Promise<void> {
    const warmingPromises = userIds.map(userId => this.warmUserCache(userId));
    await Promise.all(warmingPromises);
  }

  async warmFrequentSearches(): Promise<void> {
    // Common search patterns that should be pre-cached
    const commonSearches: UserSearchQuery[] = [
      { role: 'DOCTOR', page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' },
      { role: 'PATIENT', page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' },
      { page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' }, // All users
    ];

    const warmingPromises = commonSearches.map(async (query) => {
      const cacheKey = this.generateSearchKey(query);
      const result = await super.searchUsers(query);
      await this.searchCache.warmCache(cacheKey, result);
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
    await this.userCache.invalidatePattern('*');
    await this.profileCache.invalidatePattern('*');
    await this.searchCache.invalidatePattern('*');
    await this.statsCache.invalidatePattern('*');
  }

  async preloadCache(): Promise<void> {
    // Warm stats cache
    await this.getUserStats();
    
    // Warm frequent searches
    await this.warmFrequentSearches();
    
    // Get recently active users (this would typically come from analytics)
    const recentlyActiveUserIds = await this.getRecentlyActiveUserIds();
    await this.warmPopularUsersCache(recentlyActiveUserIds);
  }

  private async getRecentlyActiveUserIds(): Promise<string[]> {
    // This would typically query activity logs or analytics
    // For now, return empty array - this can be implemented based on user activity
    return [];
  }

  // Cache event handlers for external updates
  async handleUserUpdated(userId: string): Promise<void> {
    await this.invalidateUserCaches(userId);
  }

  async handleUserDeleted(userId: string): Promise<void> {
    await this.invalidateUserCaches(userId);
    await this.statsCache.invalidatePattern('*');
  }

  async handleBulkUserUpdate(): Promise<void> {
    await this.clearAllCaches();
  }
}