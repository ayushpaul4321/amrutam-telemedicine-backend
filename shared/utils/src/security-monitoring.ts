import { SecurityEventLogger } from './security';

/**
 * Simple logger interface for security monitoring
 */
const logger = {
  warn: (message: string, data?: any) => {
    console.warn(`[SECURITY-MONITORING] ${message}`, data ? JSON.stringify(data) : '');
  },
  error: (message: string, data?: any) => {
    console.error(`[SECURITY-MONITORING] ${message}`, data ? JSON.stringify(data) : '');
  },
  info: (message: string, data?: any) => {
    console.info(`[SECURITY-MONITORING] ${message}`, data ? JSON.stringify(data) : '');
  },
  debug: (message: string, data?: any) => {
    console.debug(`[SECURITY-MONITORING] ${message}`, data ? JSON.stringify(data) : '');
  }
};

/**
 * Security Monitoring Service
 * Advanced threat detection and security monitoring capabilities
 */
export class SecurityMonitoringService {
  private static instance: SecurityMonitoringService;
  private suspiciousActivityCache = new Map<string, SuspiciousActivity>();
  private ipBlocklist = new Set<string>();
  private threatPatterns: ThreatPattern[] = [];

  private constructor() {
    this.initializeThreatPatterns();
    this.startCleanupTimer();
  }

  public static getInstance(): SecurityMonitoringService {
    if (!SecurityMonitoringService.instance) {
      SecurityMonitoringService.instance = new SecurityMonitoringService();
    }
    return SecurityMonitoringService.instance;
  }

  /**
   * Initialize threat detection patterns
   */
  private initializeThreatPatterns(): void {
    this.threatPatterns = [
      // SQL Injection patterns
      {
        name: 'SQL_INJECTION',
        patterns: [
          /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/gi,
          /(\b(UNION|OR|AND)\s+\d+\s*=\s*\d+)/gi,
          /(--|\/\*|\*\/|;)/g,
          /(\'\s*(OR|AND)\s*\'\w*\'\s*=\s*\'\w*)/gi
        ],
        severity: 'HIGH',
        description: 'SQL injection attempt detected'
      },
      // XSS patterns
      {
        name: 'XSS_ATTACK',
        patterns: [
          /<script[^>]*>.*?<\/script>/gi,
          /javascript:/gi,
          /on\w+\s*=/gi,
          /<iframe[^>]*>/gi,
          /<object[^>]*>/gi,
          /<embed[^>]*>/gi,
          /eval\s*\(/gi,
          /document\.cookie/gi
        ],
        severity: 'HIGH',
        description: 'Cross-site scripting (XSS) attempt detected'
      },
      // Path traversal patterns
      {
        name: 'PATH_TRAVERSAL',
        patterns: [
          /\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e%5c/gi,
          /\/etc\/passwd|\/etc\/shadow|\/proc\/|\/sys\//gi,
          /\\windows\\system32|\\boot\.ini/gi
        ],
        severity: 'HIGH',
        description: 'Path traversal attempt detected'
      },
      // Command injection patterns
      {
        name: 'COMMAND_INJECTION',
        patterns: [
          /[;&|`$(){}[\]\\]/g,
          /\b(cat|ls|pwd|whoami|id|uname|ps|netstat|ifconfig|ping|wget|curl)\b/gi,
          /\b(rm|mv|cp|chmod|chown|kill|killall)\b/gi
        ],
        severity: 'CRITICAL',
        description: 'Command injection attempt detected'
      },
      // LDAP injection patterns
      {
        name: 'LDAP_INJECTION',
        patterns: [
          /[()&|!*]/g,
          /\(\|\(/gi,
          /\(\&\(/gi,
          /\(\!\(/gi
        ],
        severity: 'HIGH',
        description: 'LDAP injection attempt detected'
      },
      // NoSQL injection patterns
      {
        name: 'NOSQL_INJECTION',
        patterns: [
          /\$where/gi,
          /\$ne/gi,
          /\$gt/gi,
          /\$lt/gi,
          /\$regex/gi,
          /\$or/gi,
          /\$and/gi
        ],
        severity: 'HIGH',
        description: 'NoSQL injection attempt detected'
      }
    ];
  }

  /**
   * Analyze request for security threats
   */
  public analyzeRequest(requestData: {
    ip: string;
    userAgent?: string;
    path: string;
    method: string;
    query?: any;
    body?: any;
    headers?: any;
    userId?: string;
    correlationId?: string;
  }): SecurityAnalysisResult {
    const threats: DetectedThreat[] = [];
    const requestString = JSON.stringify({
      query: requestData.query,
      body: requestData.body,
      path: requestData.path
    });

    // Check against threat patterns
    for (const pattern of this.threatPatterns) {
      for (const regex of pattern.patterns) {
        if (regex.test(requestString)) {
          threats.push({
            type: pattern.name,
            severity: pattern.severity as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
            description: pattern.description,
            pattern: regex.source
          });
          break; // Only report once per pattern type
        }
      }
    }

    // Check for suspicious user agents
    if (requestData.userAgent) {
      const suspiciousAgents = [
        /sqlmap/i, /nikto/i, /nessus/i, /burp/i, /nmap/i, /masscan/i,
        /acunetix/i, /w3af/i, /skipfish/i, /wpscan/i, /dirb/i, /gobuster/i
      ];

      for (const agentPattern of suspiciousAgents) {
        if (agentPattern.test(requestData.userAgent)) {
          threats.push({
            type: 'SUSPICIOUS_USER_AGENT',
            severity: 'MEDIUM',
            description: 'Suspicious user agent detected',
            pattern: agentPattern.source
          });
          break;
        }
      }
    }

    // Check for rate limiting violations
    const rateLimitViolation = this.checkRateLimitViolation(requestData.ip, requestData.userId);
    if (rateLimitViolation) {
      threats.push(rateLimitViolation);
    }

    // Update suspicious activity tracking
    if (threats.length > 0) {
      this.updateSuspiciousActivity(requestData.ip, requestData.userId, threats);
    }

    // Check if IP should be blocked
    const shouldBlock = this.shouldBlockIP(requestData.ip);

    return {
      threats,
      riskScore: this.calculateRiskScore(threats),
      shouldBlock,
      recommendations: this.generateRecommendations(threats)
    };
  }

  /**
   * Check for rate limiting violations
   */
  private checkRateLimitViolation(ip: string, userId?: string): DetectedThreat | null {
    const key = userId || ip;
    const activity = this.suspiciousActivityCache.get(key);
    
    if (activity && activity.requestCount > 100) { // Threshold for suspicious activity
      return {
        type: 'RATE_LIMIT_VIOLATION',
        severity: 'MEDIUM',
        description: 'Excessive request rate detected',
        pattern: 'request_count_threshold'
      };
    }

    return null;
  }

  /**
   * Update suspicious activity tracking
   */
  private updateSuspiciousActivity(ip: string, userId: string | undefined, threats: DetectedThreat[]): void {
    const key = userId || ip;
    const now = Date.now();
    
    let activity = this.suspiciousActivityCache.get(key);
    if (!activity) {
      activity = {
        ip,
        userId,
        firstSeen: now,
        lastSeen: now,
        requestCount: 0,
        threatCount: 0,
        threatTypes: new Set(),
        severity: 'LOW'
      };
    }

    activity.lastSeen = now;
    activity.requestCount++;
    activity.threatCount += threats.length;

    // Update threat types and severity
    for (const threat of threats) {
      activity.threatTypes.add(threat.type);
      if (this.getSeverityLevel(threat.severity) > this.getSeverityLevel(activity.severity)) {
        activity.severity = threat.severity;
      }
    }

    this.suspiciousActivityCache.set(key, activity);

    // Log security event
    SecurityEventLogger.logSuspiciousActivity('Threat patterns detected', {
      userId,
      ip,
      correlationId: 'security-monitoring',
      patterns: threats.map(t => t.description)
    });
  }

  /**
   * Check if IP should be blocked
   */
  private shouldBlockIP(ip: string): boolean {
    if (this.ipBlocklist.has(ip)) {
      return true;
    }

    const activity = this.suspiciousActivityCache.get(ip);
    if (activity) {
      // Block if high threat count or critical severity
      if (activity.threatCount > 10 || activity.severity === 'CRITICAL') {
        this.ipBlocklist.add(ip);
        logger.warn('IP blocked due to suspicious activity', {
          ip,
          threatCount: activity.threatCount,
          severity: activity.severity,
          threatTypes: Array.from(activity.threatTypes)
        });
        return true;
      }
    }

    return false;
  }

  /**
   * Calculate risk score based on threats
   */
  private calculateRiskScore(threats: DetectedThreat[]): number {
    let score = 0;
    
    for (const threat of threats) {
      switch (threat.severity) {
        case 'LOW':
          score += 1;
          break;
        case 'MEDIUM':
          score += 3;
          break;
        case 'HIGH':
          score += 7;
          break;
        case 'CRITICAL':
          score += 15;
          break;
      }
    }

    return Math.min(score, 100); // Cap at 100
  }

  /**
   * Generate security recommendations
   */
  private generateRecommendations(threats: DetectedThreat[]): string[] {
    const recommendations: string[] = [];
    const threatTypes = new Set(threats.map(t => t.type));

    if (threatTypes.has('SQL_INJECTION')) {
      recommendations.push('Review database query parameterization');
      recommendations.push('Implement input validation and sanitization');
    }

    if (threatTypes.has('XSS_ATTACK')) {
      recommendations.push('Implement Content Security Policy (CSP)');
      recommendations.push('Use output encoding for user-generated content');
    }

    if (threatTypes.has('PATH_TRAVERSAL')) {
      recommendations.push('Validate and sanitize file paths');
      recommendations.push('Implement proper access controls for file operations');
    }

    if (threatTypes.has('COMMAND_INJECTION')) {
      recommendations.push('Avoid executing system commands with user input');
      recommendations.push('Use parameterized commands and input validation');
    }

    if (threatTypes.has('SUSPICIOUS_USER_AGENT')) {
      recommendations.push('Consider implementing user agent filtering');
      recommendations.push('Monitor for automated scanning tools');
    }

    if (recommendations.length === 0) {
      recommendations.push('Continue monitoring for suspicious activity');
    }

    return recommendations;
  }

  /**
   * Get severity level as number for comparison
   */
  private getSeverityLevel(severity: string): number {
    switch (severity) {
      case 'LOW': return 1;
      case 'MEDIUM': return 2;
      case 'HIGH': return 3;
      case 'CRITICAL': return 4;
      default: return 0;
    }
  }

  /**
   * Get suspicious activity summary
   */
  public getSuspiciousActivitySummary(): SuspiciousActivitySummary {
    const activities = Array.from(this.suspiciousActivityCache.values());
    
    return {
      totalSuspiciousIPs: activities.length,
      blockedIPs: this.ipBlocklist.size,
      criticalThreats: activities.filter(a => a.severity === 'CRITICAL').length,
      highThreats: activities.filter(a => a.severity === 'HIGH').length,
      topThreatTypes: this.getTopThreatTypes(activities),
      recentActivity: activities
        .sort((a, b) => b.lastSeen - a.lastSeen)
        .slice(0, 10)
        .map(a => ({
          ip: a.ip,
          userId: a.userId,
          threatCount: a.threatCount,
          severity: a.severity,
          lastSeen: new Date(a.lastSeen)
        }))
    };
  }

  /**
   * Get top threat types
   */
  private getTopThreatTypes(activities: SuspiciousActivity[]): Array<{ type: string; count: number }> {
    const threatCounts = new Map<string, number>();
    
    for (const activity of activities) {
      for (const threatType of activity.threatTypes) {
        threatCounts.set(threatType, (threatCounts.get(threatType) || 0) + 1);
      }
    }

    return Array.from(threatCounts.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  /**
   * Clear old suspicious activity data
   */
  private startCleanupTimer(): void {
    setInterval(() => {
      const now = Date.now();
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours

      for (const [key, activity] of this.suspiciousActivityCache.entries()) {
        if (now - activity.lastSeen > maxAge) {
          this.suspiciousActivityCache.delete(key);
        }
      }

      // Clear old blocked IPs (optional - you might want to persist these)
      // This is a simple implementation - in production, you'd want more sophisticated IP management
    }, 60 * 60 * 1000); // Run every hour
  }

  /**
   * Manually block an IP address
   */
  public blockIP(ip: string, reason: string): void {
    this.ipBlocklist.add(ip);
    logger.warn('IP manually blocked', { ip, reason });
    
    SecurityEventLogger.logSecurityEvent('IP_BLOCKED', 'HIGH', {
      ip,
      additionalData: { reason, manual: true }
    });
  }

  /**
   * Unblock an IP address
   */
  public unblockIP(ip: string): void {
    this.ipBlocklist.delete(ip);
    logger.info('IP unblocked', { ip });
    
    SecurityEventLogger.logSecurityEvent('IP_UNBLOCKED', 'LOW', {
      ip,
      additionalData: { manual: true }
    });
  }

  /**
   * Check if IP is blocked
   */
  public isIPBlocked(ip: string): boolean {
    return this.ipBlocklist.has(ip);
  }

  /**
   * Get blocked IPs list
   */
  public getBlockedIPs(): string[] {
    return Array.from(this.ipBlocklist);
  }
}

// Types and interfaces
interface ThreatPattern {
  name: string;
  patterns: RegExp[];
  severity: string;
  description: string;
}

interface DetectedThreat {
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  pattern: string;
}

interface SecurityAnalysisResult {
  threats: DetectedThreat[];
  riskScore: number;
  shouldBlock: boolean;
  recommendations: string[];
}

interface SuspiciousActivity {
  ip: string;
  userId?: string;
  firstSeen: number;
  lastSeen: number;
  requestCount: number;
  threatCount: number;
  threatTypes: Set<string>;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

interface SuspiciousActivitySummary {
  totalSuspiciousIPs: number;
  blockedIPs: number;
  criticalThreats: number;
  highThreats: number;
  topThreatTypes: Array<{ type: string; count: number }>;
  recentActivity: Array<{
    ip: string;
    userId?: string;
    threatCount: number;
    severity: string;
    lastSeen: Date;
  }>;
}

export {
  SecurityAnalysisResult,
  DetectedThreat,
  SuspiciousActivity,
  SuspiciousActivitySummary
};