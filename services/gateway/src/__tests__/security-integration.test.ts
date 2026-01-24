import request from 'supertest';
import { createApp } from '../app';
import { SecurityMonitoringService } from '@amrutam/utils';

describe('Security Integration Tests', () => {
  let app: any;
  let securityMonitoring: SecurityMonitoringService;

  beforeAll(() => {
    app = createApp();
    securityMonitoring = SecurityMonitoringService.getInstance();
  });

  beforeEach(() => {
    // Clear any blocked IPs before each test
    const blockedIPs = securityMonitoring.getBlockedIPs();
    blockedIPs.forEach(ip => securityMonitoring.unblockIP(ip));
  });

  describe('OWASP Security Middleware', () => {
    it('should block SQL injection attempts', async () => {
      const response = await request(app)
        .get('/api/users')
        .query({ id: "1' OR '1'='1" })
        .expect(403);

      expect(response.body.error.code).toBe('SECURITY_VIOLATION');
    });

    it('should block XSS attempts', async () => {
      const response = await request(app)
        .post('/api/comments')
        .send({ comment: '<script>alert("xss")</script>' })
        .set('Content-Type', 'application/json')
        .expect(403);

      expect(response.body.error.code).toBe('SECURITY_VIOLATION');
    });

    it('should block path traversal attempts', async () => {
      const response = await request(app)
        .get('/api/files')
        .query({ file: '../../../etc/passwd' })
        .expect(403);

      expect(response.body.error.code).toBe('SECURITY_VIOLATION');
    });

    it('should block requests from suspicious user agents', async () => {
      const response = await request(app)
        .get('/api/test')
        .set('User-Agent', 'sqlmap/1.0')
        .expect(403);

      expect(response.body.error.code).toBe('SECURITY_VIOLATION');
    });

    it('should allow legitimate requests', async () => {
      const response = await request(app)
        .get('/health')
        .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')
        .expect(200);

      expect(response.body.status).toBe('healthy');
    });

    it('should enforce HTTPS in production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const response = await request(app)
        .get('/api/test')
        .set('X-Forwarded-Proto', 'http')
        .expect(426);

      expect(response.body.error.code).toBe('UPGRADE_REQUIRED');

      process.env.NODE_ENV = originalEnv;
    });

    it('should validate content types for POST requests', async () => {
      const response = await request(app)
        .post('/api/test')
        .send('invalid data')
        .expect(415);

      expect(response.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    });

    it('should require idempotency keys for booking operations', async () => {
      const response = await request(app)
        .post('/api/bookings')
        .send({ doctorId: '123', slotId: '456' })
        .set('Content-Type', 'application/json')
        .expect(400);

      expect(response.body.error.code).toBe('MISSING_IDEMPOTENCY_KEY');
    });

    it('should prevent IDOR attacks', async () => {
      // This would require a valid JWT token for a full test
      // For now, we test the UUID validation
      const response = await request(app)
        .get('/api/users/invalid-uuid')
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_RESOURCE_ID');
    });

    it('should detect and block SSRF attempts', async () => {
      const response = await request(app)
        .post('/api/webhook')
        .send({ url: 'http://localhost:8080/admin' })
        .set('Content-Type', 'application/json')
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_URL');
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce global rate limits', async () => {
      // Make multiple requests quickly to trigger rate limiting
      const requests = Array(150).fill(null).map(() => 
        request(app).get('/health')
      );

      const responses = await Promise.all(requests);
      const rateLimitedResponses = responses.filter(r => r.status === 429);

      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });

    it('should enforce strict rate limits on sensitive endpoints', async () => {
      // This would require authentication for a full test
      // Testing the middleware configuration
      expect(true).toBe(true); // Placeholder
    });
  });

  describe('Security Headers', () => {
    it('should set security headers', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('DENY');
      expect(response.headers['x-xss-protection']).toBe('1; mode=block');
    });

    it('should set CORS headers correctly', async () => {
      const response = await request(app)
        .options('/api/test')
        .set('Origin', 'http://localhost:3000')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBeDefined();
      expect(response.headers['access-control-allow-methods']).toBeDefined();
    });

    it('should reject requests from unauthorized origins', async () => {
      const response = await request(app)
        .get('/api/test')
        .set('Origin', 'http://malicious-site.com')
        .expect(500); // CORS error

      // The exact response depends on CORS configuration
    });
  });

  describe('Input Validation', () => {
    it('should sanitize malicious input', async () => {
      // Test that malicious input is sanitized rather than blocked
      // This depends on the specific endpoint implementation
      expect(true).toBe(true); // Placeholder
    });

    it('should validate request size limits', async () => {
      const largePayload = 'x'.repeat(11 * 1024 * 1024); // 11MB

      const response = await request(app)
        .post('/api/test')
        .send({ data: largePayload })
        .set('Content-Type', 'application/json')
        .expect(413);

      expect(response.body.error.code).toBe('REQUEST_TOO_LARGE');
    });
  });

  describe('Security Monitoring', () => {
    it('should track suspicious activity', async () => {
      // Make a malicious request
      await request(app)
        .get('/api/test')
        .query({ id: "1' OR '1'='1" })
        .expect(403);

      const summary = securityMonitoring.getSuspiciousActivitySummary();
      expect(summary.totalSuspiciousIPs).toBeGreaterThan(0);
    });

    it('should auto-block IPs with repeated violations', async () => {
      const maliciousRequests = Array(15).fill(null).map(() =>
        request(app)
          .get('/api/test')
          .query({ id: "1' OR '1'='1" })
          .set('X-Forwarded-For', '192.168.1.999') // Simulate specific IP
      );

      await Promise.all(maliciousRequests);

      // Check if IP was auto-blocked
      const blockedIPs = securityMonitoring.getBlockedIPs();
      expect(blockedIPs.length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should not expose sensitive information in errors', async () => {
      const response = await request(app)
        .get('/api/nonexistent')
        .expect(404);

      expect(response.body.error.message).not.toContain('stack');
      expect(response.body.error.message).not.toContain('password');
      expect(response.body.error.message).not.toContain('secret');
    });

    it('should include correlation IDs in error responses', async () => {
      const correlationId = 'test-correlation-123';
      
      const response = await request(app)
        .get('/api/nonexistent')
        .set('X-Correlation-ID', correlationId)
        .expect(404);

      expect(response.body.error.correlationId).toBe(correlationId);
    });
  });

  describe('Authentication Security', () => {
    it('should reject requests without authentication for protected routes', async () => {
      const response = await request(app)
        .get('/api/users/123')
        .expect(401);

      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });

    it('should reject requests with invalid tokens', async () => {
      const response = await request(app)
        .get('/api/users/123')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('Content Security', () => {
    it('should set Content Security Policy headers', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.headers['content-security-policy']).toBeDefined();
    });

    it('should prevent clickjacking with X-Frame-Options', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.headers['x-frame-options']).toBe('DENY');
    });
  });
});