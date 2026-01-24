import { Router, Request, Response } from 'express';
import { HealthService } from '../services/health.service';
import { logger } from '../utils/logger';

const router = Router();
const healthService = new HealthService();

// Gateway health endpoint
router.get('/health', async (req: Request, res: Response) => {
  const correlationId = req.headers['x-correlation-id'] as string;
  
  try {
    const health = await healthService.getGatewayHealth();
    
    const statusCode = health.status === 'healthy' ? 200 : 
                      health.status === 'degraded' ? 200 : 503;
    
    logger.info('Health check requested', {
      correlationId,
      overallStatus: health.status,
      healthyServices: health.services.filter(s => s.status === 'healthy').length,
      totalServices: health.services.length,
    });
    
    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check failed', {
      correlationId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    
    res.status(500).json({
      error: {
        code: 'HEALTH_CHECK_ERROR',
        message: 'Health check failed',
        correlationId,
      },
    });
  }
});

// Individual service health endpoint
router.get('/health/:serviceName', async (req: Request, res: Response) => {
  const correlationId = req.headers['x-correlation-id'] as string;
  const { serviceName } = req.params;
  
  try {
    const services = await healthService.checkAllServices();
    const service = services.find(s => s.service === serviceName);
    
    if (!service) {
      return res.status(404).json({
        error: {
          code: 'SERVICE_NOT_FOUND',
          message: `Service '${serviceName}' not found`,
          correlationId,
        },
      });
    }
    
    const statusCode = service.status === 'healthy' ? 200 : 503;
    
    logger.info('Individual service health check', {
      correlationId,
      serviceName,
      status: service.status,
      responseTime: service.responseTime,
    });
    
    res.status(statusCode).json(service);
  } catch (error) {
    logger.error('Service health check failed', {
      correlationId,
      serviceName,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    
    res.status(500).json({
      error: {
        code: 'SERVICE_HEALTH_CHECK_ERROR',
        message: 'Service health check failed',
        correlationId,
      },
    });
  }
});

// Readiness probe (for Kubernetes)
router.get('/ready', async (req: Request, res: Response) => {
  const correlationId = req.headers['x-correlation-id'] as string;
  
  try {
    const health = await healthService.getGatewayHealth();
    
    // Gateway is ready if at least 50% of services are healthy
    const healthyCount = health.services.filter(s => s.status === 'healthy').length;
    const totalCount = health.services.length;
    const isReady = healthyCount >= Math.ceil(totalCount / 2);
    
    if (isReady) {
      res.status(200).json({
        status: 'ready',
        timestamp: new Date().toISOString(),
        correlationId,
      });
    } else {
      res.status(503).json({
        status: 'not ready',
        timestamp: new Date().toISOString(),
        correlationId,
        reason: `Only ${healthyCount}/${totalCount} services are healthy`,
      });
    }
  } catch (error) {
    logger.error('Readiness check failed', {
      correlationId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    
    res.status(503).json({
      status: 'not ready',
      timestamp: new Date().toISOString(),
      correlationId,
      error: 'Readiness check failed',
    });
  }
});

// Liveness probe (for Kubernetes)
router.get('/live', (req: Request, res: Response) => {
  const correlationId = req.headers['x-correlation-id'] as string;
  
  res.status(200).json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    correlationId,
  });
});

export default router;