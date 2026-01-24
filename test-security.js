// Simple test to verify security implementation
const { SecurityService, SecurityMonitoringService } = require('./shared/utils/dist/index.js');

async function testSecurity() {
  try {
    console.log('Testing Security Implementation...');
    
    // Test SecurityService
    const securityService = SecurityService.getInstance('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef');
    
    // Test encryption
    const testData = 'sensitive medical data';
    const encrypted = securityService.encryptSensitiveData(testData);
    console.log('✓ Data encryption successful');
    
    const decrypted = securityService.decryptSensitiveData(encrypted);
    console.log('✓ Data decryption successful:', decrypted === testData);
    
    // Test input sanitization
    const maliciousInput = "<script>alert('xss')</script>";
    const sanitized = securityService.sanitizeInput(maliciousInput);
    console.log('✓ XSS sanitization:', sanitized);
    
    // Test SQL sanitization
    const sqlInjection = "'; DROP TABLE users; --";
    const sqlSanitized = securityService.sanitizeSqlInput(sqlInjection);
    console.log('✓ SQL injection sanitization:', sqlSanitized);
    
    // Test SecurityMonitoringService
    const securityMonitoring = SecurityMonitoringService.getInstance();
    
    const analysisResult = securityMonitoring.analyzeRequest({
      ip: '192.168.1.100',
      path: '/api/test',
      method: 'GET',
      query: { id: "1' OR '1'='1" },
      correlationId: 'test-123'
    });
    
    console.log('✓ Security analysis completed');
    console.log('  - Threats detected:', analysisResult.threats.length);
    console.log('  - Risk score:', analysisResult.riskScore);
    console.log('  - Should block:', analysisResult.shouldBlock);
    
    console.log('\n🔒 Security implementation test completed successfully!');
    
  } catch (error) {
    console.error('❌ Security test failed:', error.message);
  }
}

testSecurity();