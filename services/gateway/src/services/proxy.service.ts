import * as http from 'http';
import * as https from 'https';
import { URL } from 'url';
import { Request, Response, NextFunction } from 'express';
import { config } from '../config';
import { ProxyRoute, AuthenticatedRequest } from '../types';
import { logger } from '../utils/logger';

export class ProxyService {
  private routes: ProxyRoute[] = [
    // Auth service routes
    {
      path: '/api/auth',
      target: config.services.auth.url,
      pathRewrite: { '^/api/auth': '' },
      changeOrigin: true,
      timeout: config.services.auth.timeout,
      auth: false, // Auth endpoints don't require authentication
    },

    // User service routes
    {
      path: '/api/users',
      target: config.services.user.url,
      pathRewrite: { '^/api/users': '' },
      changeOrigin: true,
      timeout: config.services.user.timeout,
      auth: true,
    },
    {
      path: '/api/doctors',
      target: config.services.user.url,
      pathRewrite: { '^/api/doctors': '/doctors' },
      changeOrigin: true,
      timeout: config.services.user.timeout,
      auth: false, // Public doctor search
    },

    // Booking service routes
    {
      path: '/api/bookings',
      target: config.services.booking.url,
      pathRewrite: { '^/api/bookings': '' },
      changeOrigin: true,
      timeout: config.services.booking.timeout,
      auth: true,
    },
    {
      path: '/api/availability',
      target: config.services.booking.url,
      pathRewrite: { '^/api/availability': '/availability' },
      changeOrigin: true,
      timeout: config.services.booking.timeout,
      auth: false, // Public availability check
    },

    // Consultation service routes
    {
      path: '/api/consultations',
      target: config.services.consultation.url,
      pathRewrite: { '^/api/consultations': '' },
      changeOrigin: true,
      timeout: config.services.consultation.timeout,
      auth: true,
      roles: ['DOCTOR', 'PATIENT'],
    },
    {
      path: '/api/prescriptions',
      target: config.services.consultation.url,
      pathRewrite: { '^/api/prescriptions': '/prescriptions' },
      changeOrigin: true,
      timeout: config.services.consultation.timeout,
      auth: true,
      roles: ['DOCTOR', 'PATIENT'],
    },

    // Audit service routes (admin only)
    {
      path: '/api/audit',
      target: config.services.audit.url,
      pathRewrite: { '^/api/audit': '' },
      changeOrigin: true,
      timeout: config.services.audit.timeout,
      auth: true,
      roles: ['ADMIN'],
    },
  ];

  public createProxy(route: ProxyRoute) {
    return (req: Request, res: Response, next: NextFunction) => {
      const correlationId = req.headers['x-correlation-id'] as string;
      
      try {
        // Rewrite path
        let targetPath = req.path;
        if (route.pathRewrite) {
          for (const [pattern, replacement] of Object.entries(route.pathRewrite)) {
            targetPath = targetPath.replace(new RegExp(pattern), replacement);
          }
        }

        const targetUrl = new URL(targetPath + (req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : ''), route.target);
        const client = targetUrl.protocol === 'https:' ? https : http;

        logger.debug('Proxying request', {
          correlationId,
          originalPath: req.path,
          targetUrl: targetUrl.toString(),
          method: req.method,
          userId: req.user?.id,
        });

        const proxyReq = client.request(targetUrl, {
          method: req.method,
          headers: {
            ...req.headers,
            'X-Correlation-ID': correlationId,
            'X-User-ID': req.user?.id || '',
            'X-User-Role': req.user?.role || '',
            'X-User-Email': req.user?.email || '',
            host: targetUrl.host,
          },
          timeout: route.timeout || 5000,
        }, (proxyRes) => {
          logger.debug('Proxy response received', {
            correlationId,
            statusCode: proxyRes.statusCode,
            path: req.path,
            target: route.target,
          });

          // Set response headers
          if (proxyRes.headers) {
            Object.entries(proxyRes.headers).forEach(([key, value]) => {
              if (value) {
                res.setHeader(key, value);
              }
            });
          }

          // Ensure correlation ID is passed through
          res.setHeader('X-Correlation-ID', correlationId);
          
          // Set status code
          res.status(proxyRes.statusCode || 500);
          
          // Pipe response
          proxyRes.pipe(res);
        });

        proxyReq.on('error', (err) => {
          logger.error('Proxy error', {
            correlationId,
            error: err.message,
            path: req.path,
            target: route.target,
            method: req.method,
          });

          if (!res.headersSent) {
            res.status(502).json({
              error: {
                code: 'PROXY_ERROR',
                message: 'Service temporarily unavailable',
                correlationId,
                details: {
                  service: route.target,
                  path: req.path,
                },
              },
            });
          }
        });

        proxyReq.on('timeout', () => {
          logger.error('Proxy timeout', {
            correlationId,
            path: req.path,
            target: route.target,
            method: req.method,
          });

          if (!res.headersSent) {
            res.status(504).json({
              error: {
                code: 'PROXY_TIMEOUT',
                message: 'Service request timeout',
                correlationId,
              },
            });
          }
        });

        // Forward request body if present
        if (req.body && (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH')) {
          proxyReq.write(JSON.stringify(req.body));
        }

        proxyReq.end();
      } catch (error) {
        logger.error('Proxy setup error', {
          correlationId,
          error: error instanceof Error ? error.message : 'Unknown error',
          path: req.path,
          target: route.target,
        });

        res.status(500).json({
          error: {
            code: 'PROXY_SETUP_ERROR',
            message: 'Failed to setup proxy',
            correlationId,
          },
        });
      }
    };
  }

  public getRoutes(): ProxyRoute[] {
    return this.routes;
  }

  public findRoute(path: string): ProxyRoute | undefined {
    return this.routes.find(route => path.startsWith(route.path));
  }
}