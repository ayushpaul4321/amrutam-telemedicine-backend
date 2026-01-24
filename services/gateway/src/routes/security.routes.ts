import { Router, Request, Response } from 'express';
import { SecurityMonitoringService } from '@amrutam/utils';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';
import { strictRateLimit } from '../middleware/rate-limit.middleware';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

const router = Router();
const securityMonitoring = SecurityMonitoringService.getInstance();

/**
 * Get security monitoring dashboard
 * Admin only endpoint with strict rate limiting
 */
router.get('/dashboard',
  authenticateToken,
  requireRole(['ADMIN']),
  strictRateLimit,
  async (req: Request, res: Response) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    
    try {
      const summary = securityMonitoring.getSuspiciousActivitySummary();
      
      logger.info('Security dashboard accessed', {
        correlationId,
        userId: req.user?.id,
        ip: req.ip
      });

      res.json({
        success: true,
        data: {
          summary,
          timestamp: new Date().toISOString(),
          correlationId
        }
      });
    } catch (error) {
      logger.error('Error fetching security dashboard', {
        correlationId,
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id
      });

      res.status(500).json({
        error: {
          code: 'SECURITY_DASHBOARD_ERROR',
          message: 'Failed to fetch security dashboard data',
          correlationId
        }
      });
    }
  }
);

/**
 * Get blocked IPs list
 * Admin only endpoint
 */
router.get('/blocked-ips',
  authenticateToken,
  requireRole(['ADMIN']),
  strictRateLimit,
  async (req: Request, res: Response) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    
    try {
      const blockedIPs = securityMonitoring.getBlockedIPs();
      
      logger.info('Blocked IPs list accessed', {
        correlationId,
        userId: req.user?.id,
        ip: req.ip,
        blockedCount: blockedIPs.length
      });

      res.json({
        success: true,
        data: {
          blockedIPs,
          count: blockedIPs.length,
          timestamp: new Date().toISOString(),
          correlationId
        }
      });
    } catch (error) {
      logger.error('Error fetching blocked IPs', {
        correlationId,
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id
      });

      res.status(500).json({
        error: {
          code: 'BLOCKED_IPS_ERROR',
          message: 'Failed to fetch blocked IPs list',
          correlationId
        }
      });
    }
  }
);

/**
 * Block an IP address manually
 * Admin only endpoint
 */
router.post('/block-ip',
  authenticateToken,
  requireRole(['ADMIN']),
  strictRateLimit,
  async (req: Request, res: Response) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    const { ip, reason } = req.body;
    
    try {
      // Validate input
      if (!ip || typeof ip !== 'string') {
        return res.status(400).json({
          error: {
            code: 'INVALID_IP',
            message: 'Valid IP address is required',
            correlationId
          }
        });
      }

      if (!reason || typeof reason !== 'string') {
        return res.status(400).json({
          error: {
            code: 'INVALID_REASON',
            message: 'Reason for blocking is required',
            correlationId
          }
        });
      }

      // Validate IP format
      const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
      if (!ipRegex.test(ip)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_IP_FORMAT',
            message: 'Invalid IP address format',
            correlationId
          }
        });
      }

      securityMonitoring.blockIP(ip, `Manual block by admin ${req.user?.id}: ${reason}`);
      
      logger.warn('IP manually blocked', {
        correlationId,
        blockedIP: ip,
        reason,
        adminUserId: req.user?.id,
        adminIP: req.ip
      });

      res.json({
        success: true,
        data: {
          message: 'IP address blocked successfully',
          blockedIP: ip,
          reason,
          timestamp: new Date().toISOString(),
          correlationId
        }
      });
    } catch (error) {
      logger.error('Error blocking IP', {
        correlationId,
        error: error instanceof Error ? error.message : 'Unknown error',
        ip,
        userId: req.user?.id
      });

      res.status(500).json({
        error: {
          code: 'BLOCK_IP_ERROR',
          message: 'Failed to block IP address',
          correlationId
        }
      });
    }
  }
);

/**
 * Unblock an IP address
 * Admin only endpoint
 */
router.post('/unblock-ip',
  authenticateToken,
  requireRole(['ADMIN']),
  strictRateLimit,
  async (req: Request, res: Response) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    const { ip } = req.body;
    
    try {
      // Validate input
      if (!ip || typeof ip !== 'string') {
        return res.status(400).json({
          error: {
            code: 'INVALID_IP',
            message: 'Valid IP address is required',
            correlationId
          }
        });
      }

      // Validate IP format
      const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
      if (!ipRegex.test(ip)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_IP_FORMAT',
            message: 'Invalid IP address format',
            correlationId
          }
        });
      }

      // Check if IP is actually blocked
      if (!securityMonitoring.isIPBlocked(ip)) {
        return res.status(404).json({
          error: {
            code: 'IP_NOT_BLOCKED',
            message: 'IP address is not currently blocked',
            correlationId
          }
        });
      }

      securityMonitoring.unblockIP(ip);
      
      logger.info('IP manually unblocked', {
        correlationId,
        unblockedIP: ip,
        adminUserId: req.user?.id,
        adminIP: req.ip
      });

      res.json({
        success: true,
        data: {
          message: 'IP address unblocked successfully',
          unblockedIP: ip,
          timestamp: new Date().toISOString(),
          correlationId
        }
      });
    } catch (error) {
      logger.error('Error unblocking IP', {
        correlationId,
        error: error instanceof Error ? error.message : 'Unknown error',
        ip,
        userId: req.user?.id
      });

      res.status(500).json({
        error: {
          code: 'UNBLOCK_IP_ERROR',
          message: 'Failed to unblock IP address',
          correlationId
        }
      });
    }
  }
);

/**
 * Check if an IP is blocked
 * Admin only endpoint
 */
router.get('/check-ip/:ip',
  authenticateToken,
  requireRole(['ADMIN']),
  strictRateLimit,
  async (req: Request, res: Response) => {
    const correlationId = req.headers['x-correlation-id'] as string || uuidv4();
    const { ip } = req.params;
    
    try {
      // Validate IP format
      const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
      if (!ipRegex.test(ip)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_IP_FORMAT',
            message: 'Invalid IP address format',
            correlationId
          }
        });
      }

      const isBlocked = securityMonitoring.isIPBlocked(ip);
      
      logger.debug('IP status checked', {
        correlationId,
        checkedIP: ip,
        isBlocked,
        adminUserId: req.user?.id
      });

      res.json({
        success: true,
        data: {
          ip,
          isBlocked,
          timestamp: new Date().toISOString(),
          correlationId
        }
      });
    } catch (error) {
      logger.error('Error checking IP status', {
        correlationId,
        error: error instanceof Error ? error.message : 'Unknown error',
        ip,
        userId: req.user?.id
      });

      res.status(500).json({
        error: {
          code: 'CHECK_IP_ERROR',
          message: 'Failed to check IP status',
          correlationId
        }
      });
    }
  }
);

export default router;