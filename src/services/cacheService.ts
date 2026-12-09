// Simple cache service without Redis dependency
interface CacheOptions {
  ttl?: number; // Time to live in seconds
  compress?: boolean;
}

interface CacheEntry {
  data: any;
  expires: number;
}

export class BackendCacheService {
  private localCache: Map<string, CacheEntry> = new Map();
  private defaultTTL = 300; // 5 minutes

  constructor() {
    console.log('✅ Backend cache service initialized (local cache mode)');
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const cached = this.localCache.get(key);
      if (cached && cached.expires > Date.now()) {
        return cached.data;
      }
      
      // Remove expired entry
      if (cached) {
        this.localCache.delete(key);
      }
      
      return null;
    } catch (error) {
      console.error('Cache get error:', error);
      return null;
    }
  }

  async set(key: string, value: any, options: CacheOptions = {}): Promise<void> {
    try {
      const ttl = options.ttl || this.defaultTTL;
      
      this.localCache.set(key, {
        data: value,
        expires: Date.now() + (ttl * 1000)
      });
    } catch (error) {
      console.error('Cache set error:', error);
    }
  }

  async invalidate(pattern: string): Promise<void> {
    try {
      const keysToDelete: string[] = [];
      
      for (const key of this.localCache.keys()) {
        // Simple pattern matching - convert * to regex
        const regexPattern = pattern.replace(/\*/g, '.*');
        const regex = new RegExp(`^${regexPattern}$`);
        
        if (regex.test(key)) {
          keysToDelete.push(key);
        }
      }
      
      keysToDelete.forEach(key => this.localCache.delete(key));
      
      if (keysToDelete.length > 0) {
        console.log(`🗑️  Invalidated ${keysToDelete.length} cache entries matching pattern: ${pattern}`);
      }
    } catch (error) {
      console.error('Cache invalidate error:', error);
    }
  }

  async del(key: string): Promise<void> {
    try {
      this.localCache.delete(key);
    } catch (error) {
      console.error('Cache delete error:', error);
    }
  }

  // Helper method to cache database queries
  async cacheQuery<T>(
    key: string,
    queryFn: () => Promise<T>,
    ttl: number = this.defaultTTL
  ): Promise<T> {
    // Try to get from cache first
    const cached = await this.get<T>(key);
    if (cached) {
      return cached;
    }

    // Execute query and cache result
    const result = await queryFn();
    await this.set(key, result, { ttl });
    return result;
  }

  // Clean up expired local cache entries
  cleanupLocalCache(): void {
    const now = Date.now();
    let cleanedCount = 0;
    
    for (const [key, value] of this.localCache.entries()) {
      if (value.expires <= now) {
        this.localCache.delete(key);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      console.log(`🧹 Cleaned ${cleanedCount} expired cache entries`);
    }
  }

  // Get cache statistics
  getStats(): { size: number; entries: string[] } {
    return {
      size: this.localCache.size,
      entries: Array.from(this.localCache.keys())
    };
  }
}

export const cacheService = new BackendCacheService();

// Cleanup local cache every 5 minutes
setInterval(() => {
  cacheService.cleanupLocalCache();
}, 5 * 60 * 1000);
