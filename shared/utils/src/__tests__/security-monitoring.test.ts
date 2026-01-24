import { SecurityMonitoringService } from '../security-monitoring';

describe('SecurityMonitoringService', () => {
  let securityMonitoring: SecurityMonitoringService;

  beforeEach(() => {
    // Get a fresh instance for each test
    securityMonitoring = SecurityMonitoringService.getInstance();
  });

  describe('analyzeRequest', () => {
    it('should detect SQL injection attempts', () => {
      const requestData = {
        ip: '192.168.1.100',
        path: '/api/users',
        method: 'GET',
        query: { id: "1' OR '1'='1" },
        correlationId: 'test-123'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.threats.length).toBeGreaterThan(0);
      expect(result.threats.some(t => t.type === 'SQL_INJECTION')).toBe(true);
      expect(result.riskScore).toBeGreaterThan(0);
    });

    it('should detect XSS attempts', () => {
      const requestData = {
        ip: '192.168.1.101',
        path: '/api/comments',
        method: 'POST',
        body: { comment: '<script>alert("xss")</script>' },
        correlationId: 'test-124'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.threats.length).toBeGreaterThan(0);
      expect(result.threats.some(t => t.type === 'XSS_ATTACK')).toBe(true);
      expect(result.riskScore).toBeGreaterThan(0);
    });

    it('should detect path traversal attempts', () => {
      const requestData = {
        ip: '192.168.1.102',
        path: '/api/files',
        method: 'GET',
        query: { file: '../../../etc/passwd' },
        correlationId: 'test-125'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.threats.length).toBeGreaterThan(0);
      expect(result.threats.some(t => t.type === 'PATH_TRAVERSAL')).toBe(true);
      expect(result.riskScore).toBeGreaterThan(0);
    });

    it('should detect suspicious user agents', () => {
      const requestData = {
        ip: '192.168.1.103',
        userAgent: 'sqlmap/1.0',
        path: '/api/test',
        method: 'GET',
        correlationId: 'test-126'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.threats.length).toBeGreaterThan(0);
      expect(result.threats.some(t => t.type === 'SUSPICIOUS_USER_AGENT')).toBe(true);
      expect(result.riskScore).toBeGreaterThan(0);
    });

    it('should not flag legitimate requests', () => {
      const requestData = {
        ip: '192.168.1.104',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        path: '/api/users/123',
        method: 'GET',
        query: { include: 'profile' },
        correlationId: 'test-127'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.threats.length).toBe(0);
      expect(result.riskScore).toBe(0);
      expect(result.shouldBlock).toBe(false);
    });

    it('should calculate risk scores correctly', () => {
      const lowRiskRequest = {
        ip: '192.168.1.105',
        path: '/api/test',
        method: 'GET',
        query: { test: 'value' },
        correlationId: 'test-128'
      };

      const highRiskRequest = {
        ip: '192.168.1.106',
        path: '/api/test',
        method: 'POST',
        body: { 
          data: "'; DROP TABLE users; --",
          script: '<script>alert("xss")</script>',
          file: '../../../etc/passwd'
        },
        correlationId: 'test-129'
      };

      const lowRiskResult = securityMonitoring.analyzeRequest(lowRiskRequest);
      const highRiskResult = securityMonitoring.analyzeRequest(highRiskRequest);

      expect(highRiskResult.riskScore).toBeGreaterThan(lowRiskResult.riskScore);
      expect(highRiskResult.threats.length).toBeGreaterThan(lowRiskResult.threats.length);
    });
  });

  describe('IP blocking', () => {
    it('should block IPs manually', () => {
      const testIP = '192.168.1.200';
      
      expect(securityMonitoring.isIPBlocked(testIP)).toBe(false);
      
      securityMonitoring.blockIP(testIP, 'Test blocking');
      
      expect(securityMonitoring.isIPBlocked(testIP)).toBe(true);
      expect(securityMonitoring.getBlockedIPs()).toContain(testIP);
    });

    it('should unblock IPs', () => {
      const testIP = '192.168.1.201';
      
      securityMonitoring.blockIP(testIP, 'Test blocking');
      expect(securityMonitoring.isIPBlocked(testIP)).toBe(true);
      
      securityMonitoring.unblockIP(testIP);
      expect(securityMonitoring.isIPBlocked(testIP)).toBe(false);
      expect(securityMonitoring.getBlockedIPs()).not.toContain(testIP);
    });

    it('should auto-block IPs with high threat activity', () => {
      const testIP = '192.168.1.202';
      
      // Generate multiple high-risk requests to trigger auto-blocking
      for (let i = 0; i < 15; i++) {
        securityMonitoring.analyzeRequest({
          ip: testIP,
          path: '/api/test',
          method: 'POST',
          body: { malicious: "'; DROP TABLE users; --" },
          correlationId: `test-auto-block-${i}`
        });
      }

      expect(securityMonitoring.isIPBlocked(testIP)).toBe(true);
    });
  });

  describe('getSuspiciousActivitySummary', () => {
    it('should return activity summary', () => {
      // Generate some suspicious activity
      securityMonitoring.analyzeRequest({
        ip: '192.168.1.300',
        path: '/api/test',
        method: 'GET',
        query: { id: "1' OR '1'='1" },
        correlationId: 'test-summary-1'
      });

      securityMonitoring.analyzeRequest({
        ip: '192.168.1.301',
        path: '/api/test',
        method: 'POST',
        body: { script: '<script>alert("xss")</script>' },
        correlationId: 'test-summary-2'
      });

      const summary = securityMonitoring.getSuspiciousActivitySummary();

      expect(summary).toHaveProperty('totalSuspiciousIPs');
      expect(summary).toHaveProperty('blockedIPs');
      expect(summary).toHaveProperty('criticalThreats');
      expect(summary).toHaveProperty('highThreats');
      expect(summary).toHaveProperty('topThreatTypes');
      expect(summary).toHaveProperty('recentActivity');

      expect(summary.totalSuspiciousIPs).toBeGreaterThan(0);
      expect(Array.isArray(summary.topThreatTypes)).toBe(true);
      expect(Array.isArray(summary.recentActivity)).toBe(true);
    });
  });

  describe('threat pattern detection', () => {
    it('should detect command injection attempts', () => {
      const requestData = {
        ip: '192.168.1.400',
        path: '/api/system',
        method: 'POST',
        body: { command: 'ls -la; cat /etc/passwd' },
        correlationId: 'test-command-injection'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.threats.some(t => t.type === 'COMMAND_INJECTION')).toBe(true);
      expect(result.riskScore).toBeGreaterThan(10); // Command injection should have high score
    });

    it('should detect LDAP injection attempts', () => {
      const requestData = {
        ip: '192.168.1.401',
        path: '/api/ldap',
        method: 'POST',
        body: { filter: '(|(uid=*)(password=*))' },
        correlationId: 'test-ldap-injection'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.threats.some(t => t.type === 'LDAP_INJECTION')).toBe(true);
    });

    it('should detect NoSQL injection attempts', () => {
      const requestData = {
        ip: '192.168.1.402',
        path: '/api/mongo',
        method: 'POST',
        body: { query: { $where: 'this.password.length > 0' } },
        correlationId: 'test-nosql-injection'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.threats.some(t => t.type === 'NOSQL_INJECTION')).toBe(true);
    });
  });

  describe('recommendations', () => {
    it('should provide relevant security recommendations', () => {
      const requestData = {
        ip: '192.168.1.500',
        path: '/api/test',
        method: 'POST',
        body: { 
          sql: "SELECT * FROM users WHERE id = '1' OR '1'='1'",
          xss: '<script>alert("test")</script>'
        },
        correlationId: 'test-recommendations'
      };

      const result = securityMonitoring.analyzeRequest(requestData);

      expect(result.recommendations.length).toBeGreaterThan(0);
      expect(result.recommendations.some(r => r.includes('parameterization'))).toBe(true);
      expect(result.recommendations.some(r => r.includes('Content Security Policy'))).toBe(true);
    });
  });
});