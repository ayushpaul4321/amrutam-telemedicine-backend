import * as http from 'http';
import * as https from 'https';
import { URL } from 'url';
import { config } from '../config';
import { HealthCheckResult, ServiceConfig } from '../types';
import { logger } from '../utils/logger';

export class HealthService {
  private healthCache: Map<string, { result: HealthCheckResult; timestamp: number }> = new Map();
  private readonly cacheTimeout = 30000; // 30 seconds

  public async checkAllServices(): Promise<HealthCheckResult[]> {
    const services = Object.values(config.services);
    const healthChecks = services.map(service => this.checkService(service));
    
    return Promise.all(healthChecks);
  }

  public async checkService(service: ServiceConfig): Promise<HealthCheckResult> {
    const cacheKey = service.name;
    const cached = this.healthCache.get(cacheKey);
    
    // Return cached result if still valid
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.result;
    }

    const startTime = Date.now();
    
    try {
      const url = new URL(`${service.url}${service.healthPath}`);
      const client = url.protocol === 'https:' ? https : http;
      
      const response = await new Promise<{ statusCode: number }>((resolve, reject) => {
        const req = client.request(url, {
          method: 'GET',
          timeout: service.timeout,
        }, (res) => {
          resolve({ statusCode: res.statusCode || 500 });
        });
        
        req.on('error', reject);
        req.on('timeout', () => reject(new Error('Request timeout')));
        req.end();
      });

      const responseTime = Date.now() - startTime;
      const result: HealthCheckResult = {
        service: service.name,
        status: response.statusCode < 400 ? 'healthy' : 'unhealthy',
        responseTime,
        error: response.statusCode >= 400 ? `HTTP ${response.statusCode}` : undefined,
      };

      // Cache the result
      this.healthCache.set(cacheKey, {
        result,
        timestamp: Date.now(),
      });

      logger.debug('Health check completed', {
        service: service.name,
        status: result.status,
        responseTime,
        httpStatus: response.statusCode,
      });

      return result;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      const result: HealthCheckResult = {
        service: service.name,
        status: 'unhealthy',
        responseTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };

      // Cache the error result for a shorter time
      this.healthCache.set(cacheKey, {
        result,
        timestamp: Date.now() - (this.cacheTimeout / 2), // Cache errors for half the time
      });

      logger.warn('Health check failed', {
        service: service.name,
        error: result.error,
        responseTime,
      });

      return result;
    }
  }

  public async getGatewayHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    timestamp: string;
    services: HealthCheckResult[];
    uptime: number;
  }> {
    const services = await this.checkAllServices();
    const healthyServices = services.filter(s => s.status === 'healthy');
    
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy';
    
    if (healthyServices.length === services.length) {
      overallStatus = 'healthy';
    } else if (healthyServices.length > 0) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'unhealthy';
    }

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      services,
      uptime: process.uptime(),
    };
  }

  public clearCache(): void {
    this.healthCache.clear();
    logger.info('Health check cache cleared');
  }
}