import { DatabaseConnection } from '@amrutam/utils';
import { SecurityEventLogger } from '@amrutam/utils';
import { EncryptionService } from './encryption.service';
import { v4 as uuidv4 } from 'uuid';

/**
 * Security Audit Service
 * Handles security-specific audit logging and threat detection
 */
export class SecurityAuditService {
  private db: DatabaseConnection;
  private encryptionService: EncryptionService;

  constructor(db: DatabaseConnection, encryptionKey: string) {
    this.db = db;
    this.encryptionService = new EncryptionService(encryptionKey);
  }

  /**
   * Log security event to audit trail
   */
  async logSecurityEvent(event: {
    eventType: 'AUTH_FAILURE' | 'AUTHZ_FAILURE' | 'SUSPICIOUS_ACTIVITY' | 'DATA_ACCESS' | 'SECURITY_VIOLATION';
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    userId?: string;
    ip?: string;
    userAgent?: string;
    path?: string;
    method?: string;
    details: any;
    correlationId?: string;
  }): Promise<void> {
    const auditId = uuidv4();
    const timestamp = new Date();
    
    // Encrypt sensitive details
    const encryptedDetails = this.encryptionService.encryptObject(event.details);
    
    const query = `
      INSERT INTO security_audit_logs (
        id, event_type, severity, user_id, ip_address, user_agent, 
        path, method, encrypted_details, correlation_id, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `;
    
    await this.db.query(query, [
      auditId,
      event.eventType,
      event.severity,
      event.userId,
      event.ip,
      event.userAgent,
      event.path,
      event.method,
      JSON.stringify(encryptedDetails),
      event.correlationId,
      timestamp
    ]);
    
    // Also log to application logs
    SecurityEventLogger.logSecurityEvent(event.eventType, event.severity, {
      userId: event.userId,
      ip: event.ip,
      userAgent: event.userAgent,
      path: event.path,
      method: event.method,
      correlationId: event.correlationId,
      additionalData: event.details
    });
  }

  /**
   * Log authentication failure
   */
  async logAuthFailure(details: {
    email?: string;
    reason: string;
    ip?: string;
    userAgent?: string;
    correlationId?: string;
  }): Promise<void> {
    await this.logSecurityEvent({
      eventType: 'AUTH_FAILURE',
      severity: 'MEDIUM',
      ip: details.ip,
      userAgent: details.userAgent,
      correlationId: details.correlationId,
      details: {
        email: details.email,
        reason: details.reason,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Log authorization failure
   */
  async logAuthzFailure(details: {
    userId?: string;
    requiredRole?: string;
    userRole?: string;
    resource?: string;
    ip?: string;
    correlationId?: string;
  }): Promise<void> {
    await this.logSecurityEvent({
      eventType: 'AUTHZ_FAILURE',
      severity: 'MEDIUM',
      userId: details.userId,
      ip: details.ip,
      correlationId: details.correlationId,
      details: {
        requiredRole: details.requiredRole,
        userRole: details.userRole,
        resource: details.resource,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Log suspicious activity
   */
  async logSuspiciousActivity(details: {
    userId?: string;
    activity: string;
    patterns?: string[];
    ip?: string;
    userAgent?: string;
    path?: string;
    method?: string;
    correlationId?: string;
  }): Promise<void> {
    await this.logSecurityEvent({
      eventType: 'SUSPICIOUS_ACTIVITY',
      severity: 'HIGH',
      userId: details.userId,
      ip: details.ip,
      userAgent: details.userAgent,
      path: details.path,
      method: details.method,
      correlationId: details.correlationId,
      details: {
        activity: details.activity,
        patterns: details.patterns,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Log data access
   */
  async logDataAccess(details: {
    userId?: string;
    resource: string;
    action: string;
    resourceId?: string;
    ip?: string;
    correlationId?: string;
    success?: boolean;
  }): Promise<void> {
    await this.logSecurityEvent({
      eventType: 'DATA_ACCESS',
      severity: 'LOW',
      userId: details.userId,
      ip: details.ip,
      correlationId: details.correlationId,
      details: {
        resource: details.resource,
        action: details.action,
        resourceId: details.resourceId,
        success: details.success,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Get security events for analysis
   */
  async getSecurityEvents(filters: {
    eventType?: string;
    severity?: string;
    userId?: string;
    ip?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }): Promise<any[]> {
    let query = `
      SELECT id, event_type, severity, user_id, ip_address, user_agent,
             path, method, correlation_id, created_at
      FROM security_audit_logs
      WHERE 1=1
    `;
    
    const params: any[] = [];
    let paramIndex = 1;
    
    if (filters.eventType) {
      query += ` AND event_type = $${paramIndex++}`;
      params.push(filters.eventType);
    }
    
    if (filters.severity) {
      query += ` AND severity = $${paramIndex++}`;
      params.push(filters.severity);
    }
    
    if (filters.userId) {
      query += ` AND user_id = $${paramIndex++}`;
      params.push(filters.userId);
    }
    
    if (filters.ip) {
      query += ` AND ip_address = $${paramIndex++}`;
      params.push(filters.ip);
    }
    
    if (filters.startDate) {
      query += ` AND created_at >= $${paramIndex++}`;
      params.push(filters.startDate);
    }
    
    if (filters.endDate) {
      query += ` AND created_at <= $${paramIndex++}`;
      params.push(filters.endDate);
    }
    
    query += ` ORDER BY created_at DESC`;
    
    if (filters.limit) {
      query += ` LIMIT $${paramIndex++}`;
      params.push(filters.limit);
    }
    
    if (filters.offset) {
      query += ` OFFSET $${paramIndex++}`;
      params.push(filters.offset);
    }
    
    const result = await this.db.query(query, params);
    return result.rows;
  }

  /**
   * Analyze security threats
   */
  async analyzeThreats(timeWindow: number = 24): Promise<{
    suspiciousIPs: string[];
    failedAuthAttempts: number;
    suspiciousActivities: number;
    criticalEvents: number;
  }> {
    const startTime = new Date(Date.now() - timeWindow * 60 * 60 * 1000);
    
    // Get suspicious IPs (multiple failed attempts)
    const suspiciousIPsQuery = `
      SELECT ip_address, COUNT(*) as attempt_count
      FROM security_audit_logs
      WHERE event_type = 'AUTH_FAILURE' 
        AND created_at >= $1
        AND ip_address IS NOT NULL
      GROUP BY ip_address
      HAVING COUNT(*) >= 5
      ORDER BY attempt_count DESC
    `;
    
    const suspiciousIPsResult = await this.db.query(suspiciousIPsQuery, [startTime]);
    const suspiciousIPs = suspiciousIPsResult.rows.map(row => row.ip_address);
    
    // Count failed auth attempts
    const failedAuthQuery = `
      SELECT COUNT(*) as count
      FROM security_audit_logs
      WHERE event_type = 'AUTH_FAILURE' AND created_at >= $1
    `;
    
    const failedAuthResult = await this.db.query(failedAuthQuery, [startTime]);
    const failedAuthAttempts = parseInt(failedAuthResult.rows[0].count);
    
    // Count suspicious activities
    const suspiciousQuery = `
      SELECT COUNT(*) as count
      FROM security_audit_logs
      WHERE event_type = 'SUSPICIOUS_ACTIVITY' AND created_at >= $1
    `;
    
    const suspiciousResult = await this.db.query(suspiciousQuery, [startTime]);
    const suspiciousActivities = parseInt(suspiciousResult.rows[0].count);
    
    // Count critical events
    const criticalQuery = `
      SELECT COUNT(*) as count
      FROM security_audit_logs
      WHERE severity = 'CRITICAL' AND created_at >= $1
    `;
    
    const criticalResult = await this.db.query(criticalQuery, [startTime]);
    const criticalEvents = parseInt(criticalResult.rows[0].count);
    
    return {
      suspiciousIPs,
      failedAuthAttempts,
      suspiciousActivities,
      criticalEvents
    };
  }

  /**
   * Generate security report
   */
  async generateSecurityReport(startDate: Date, endDate: Date): Promise<{
    summary: {
      totalEvents: number;
      eventsByType: Record<string, number>;
      eventsBySeverity: Record<string, number>;
    };
    topThreats: {
      suspiciousIPs: Array<{ ip: string; count: number }>;
      failedLogins: Array<{ email: string; count: number }>;
    };
    recommendations: string[];
  }> {
    // Get event summary
    const summaryQuery = `
      SELECT 
        COUNT(*) as total_events,
        event_type,
        severity,
        COUNT(*) OVER (PARTITION BY event_type) as type_count,
        COUNT(*) OVER (PARTITION BY severity) as severity_count
      FROM security_audit_logs
      WHERE created_at BETWEEN $1 AND $2
      GROUP BY event_type, severity
    `;
    
    const summaryResult = await this.db.query(summaryQuery, [startDate, endDate]);
    
    const eventsByType: Record<string, number> = {};
    const eventsBySeverity: Record<string, number> = {};
    let totalEvents = 0;
    
    summaryResult.rows.forEach(row => {
      totalEvents = row.total_events;
      eventsByType[row.event_type] = row.type_count;
      eventsBySeverity[row.severity] = row.severity_count;
    });
    
    // Get top suspicious IPs
    const suspiciousIPsQuery = `
      SELECT ip_address, COUNT(*) as count
      FROM security_audit_logs
      WHERE created_at BETWEEN $1 AND $2
        AND event_type IN ('AUTH_FAILURE', 'SUSPICIOUS_ACTIVITY')
        AND ip_address IS NOT NULL
      GROUP BY ip_address
      ORDER BY count DESC
      LIMIT 10
    `;
    
    const suspiciousIPsResult = await this.db.query(suspiciousIPsQuery, [startDate, endDate]);
    const suspiciousIPs = suspiciousIPsResult.rows.map(row => ({
      ip: row.ip_address,
      count: parseInt(row.count)
    }));
    
    // Generate recommendations
    const recommendations: string[] = [];
    
    if (eventsBySeverity.CRITICAL > 0) {
      recommendations.push('Immediate attention required: Critical security events detected');
    }
    
    if (eventsBySeverity.HIGH > 10) {
      recommendations.push('High number of high-severity events - review security policies');
    }
    
    if (suspiciousIPs.length > 5) {
      recommendations.push('Consider implementing IP-based blocking for repeated offenders');
    }
    
    if (eventsByType.AUTH_FAILURE > 100) {
      recommendations.push('High number of authentication failures - consider strengthening password policies');
    }
    
    return {
      summary: {
        totalEvents,
        eventsByType,
        eventsBySeverity
      },
      topThreats: {
        suspiciousIPs,
        failedLogins: [] // Would need to decrypt details to get this
      },
      recommendations
    };
  }
}