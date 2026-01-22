#!/usr/bin/env ts-node

import axios from 'axios';
import { promises as fs } from 'fs';

interface ServiceHealth {
  service: string;
  port: number;
  healthy: boolean;
  response?: any;
  error?: string;
}

interface ObservabilityTest {
  name: string;
  url: string;
  expected: string | number;
  actual?: any;
  passed: boolean;
}

const SERVICES = [
  { name: 'auth-service', port: 3001 },
  { name: 'user-service', port: 3002 },
  { name: 'booking-service', port: 3003 },
  { name: 'consultation-service', port: 3004 },
  { name: 'audit-service', port: 3005 },
  { name: 'notification-service', port: 3006 }
];

const MONITORING_SERVICES = [
  { name: 'prometheus', port: 9090, path: '/api/v1/targets' },
  { name: 'grafana', port: 3000, path: '/api/health' },
  { name: 'jaeger', port: 16686, path: '/api/services' },
  { name: 'alertmanager', port: 9093, path: '/api/v1/status' }
];

async function testServiceHealth(service: { name: string; port: number }): Promise<ServiceHealth> {
  try {
    const response = await axios.get(`http://localhost:${service.port}/health`, {
      timeout: 5000
    });
    
    return {
      service: service.name,
      port: service.port,
      healthy: response.status === 200 && response.data.success === true,
      response: response.data
    };
  } catch (error) {
    return {
      service: service.name,
      port: service.port,
      healthy: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

async function testServiceMetrics(service: { name: string; port: number }): Promise<ObservabilityTest> {
  try {
    const response = await axios.get(`http://localhost:${service.port}/metrics`, {
      timeout: 5000,
      headers: { 'Accept': 'text/plain' }
    });
    
    const metricsText = response.data;
    const hasHttpMetrics = metricsText.includes('http_requests_total');
    const hasHealthMetrics = metricsText.includes('service_health');
    
    return {
      name: `${service.name} metrics`,
      url: `http://localhost:${service.port}/metrics`,
      expected: 'HTTP and health metrics present',
      actual: `HTTP metrics: ${hasHttpMetrics}, Health metrics: ${hasHealthMetrics}`,
      passed: hasHttpMetrics && hasHealthMetrics
    };
  } catch (error) {
    return {
      name: `${service.name} metrics`,
      url: `http://localhost:${service.port}/metrics`,
      expected: 'Metrics endpoint accessible',
      actual: error instanceof Error ? error.message : 'Unknown error',
      passed: false
    };
  }
}

async function testMonitoringService(service: { name: string; port: number; path: string }): Promise<ObservabilityTest> {
  try {
    const response = await axios.get(`http://localhost:${service.port}${service.path}`, {
      timeout: 5000
    });
    
    return {
      name: `${service.name} monitoring`,
      url: `http://localhost:${service.port}${service.path}`,
      expected: 'Service accessible',
      actual: `Status: ${response.status}`,
      passed: response.status === 200
    };
  } catch (error) {
    return {
      name: `${service.name} monitoring`,
      url: `http://localhost:${service.port}${service.path}`,
      expected: 'Service accessible',
      actual: error instanceof Error ? error.message : 'Unknown error',
      passed: false
    };
  }
}

async function testPrometheusTargets(): Promise<ObservabilityTest> {
  try {
    const response = await axios.get('http://localhost:9090/api/v1/targets', {
      timeout: 5000
    });
    
    const targets = response.data.data.activeTargets;
    const serviceTargets = targets.filter((target: any) => 
      SERVICES.some(service => target.labels.job === service.name)
    );
    
    const healthyTargets = serviceTargets.filter((target: any) => target.health === 'up');
    
    return {
      name: 'Prometheus service discovery',
      url: 'http://localhost:9090/api/v1/targets',
      expected: `${SERVICES.length} healthy service targets`,
      actual: `${healthyTargets.length}/${serviceTargets.length} targets healthy`,
      passed: healthyTargets.length >= SERVICES.length * 0.8 // Allow 80% success rate
    };
  } catch (error) {
    return {
      name: 'Prometheus service discovery',
      url: 'http://localhost:9090/api/v1/targets',
      expected: 'Prometheus accessible with targets',
      actual: error instanceof Error ? error.message : 'Unknown error',
      passed: false
    };
  }
}

async function testJaegerServices(): Promise<ObservabilityTest> {
  try {
    const response = await axios.get('http://localhost:16686/api/services', {
      timeout: 5000
    });
    
    const services = response.data.data || [];
    const amrutamServices = services.filter((service: string) => 
      service.includes('amrutam') || SERVICES.some(s => service.includes(s.name))
    );
    
    return {
      name: 'Jaeger trace collection',
      url: 'http://localhost:16686/api/services',
      expected: 'Amrutam services in Jaeger',
      actual: `Found services: ${amrutamServices.join(', ')}`,
      passed: amrutamServices.length > 0
    };
  } catch (error) {
    return {
      name: 'Jaeger trace collection',
      url: 'http://localhost:16686/api/services',
      expected: 'Jaeger accessible with services',
      actual: error instanceof Error ? error.message : 'Unknown error',
      passed: false
    };
  }
}

async function generateObservabilityReport(): Promise<void> {
  console.log('🔍 Testing Amrutam Telemedicine Platform Observability...\n');
  
  const healthResults: ServiceHealth[] = [];
  const testResults: ObservabilityTest[] = [];
  
  // Test service health
  console.log('📊 Testing Service Health...');
  for (const service of SERVICES) {
    const health = await testServiceHealth(service);
    healthResults.push(health);
    
    if (health.healthy) {
      console.log(`✅ ${health.service} is healthy`);
    } else {
      console.log(`❌ ${health.service} is unhealthy: ${health.error}`);
    }
  }
  
  console.log('\n📈 Testing Service Metrics...');
  for (const service of SERVICES) {
    const metricsTest = await testServiceMetrics(service);
    testResults.push(metricsTest);
    
    if (metricsTest.passed) {
      console.log(`✅ ${metricsTest.name} - metrics available`);
    } else {
      console.log(`❌ ${metricsTest.name} - ${metricsTest.actual}`);
    }
  }
  
  console.log('\n🔧 Testing Monitoring Infrastructure...');
  for (const service of MONITORING_SERVICES) {
    const monitoringTest = await testMonitoringService(service);
    testResults.push(monitoringTest);
    
    if (monitoringTest.passed) {
      console.log(`✅ ${monitoringTest.name} is accessible`);
    } else {
      console.log(`❌ ${monitoringTest.name} - ${monitoringTest.actual}`);
    }
  }
  
  // Test Prometheus targets
  console.log('\n🎯 Testing Prometheus Service Discovery...');
  const prometheusTest = await testPrometheusTargets();
  testResults.push(prometheusTest);
  
  if (prometheusTest.passed) {
    console.log(`✅ ${prometheusTest.name} - ${prometheusTest.actual}`);
  } else {
    console.log(`❌ ${prometheusTest.name} - ${prometheusTest.actual}`);
  }
  
  // Test Jaeger services
  console.log('\n🔍 Testing Jaeger Trace Collection...');
  const jaegerTest = await testJaegerServices();
  testResults.push(jaegerTest);
  
  if (jaegerTest.passed) {
    console.log(`✅ ${jaegerTest.name} - ${jaegerTest.actual}`);
  } else {
    console.log(`❌ ${jaegerTest.name} - ${jaegerTest.actual}`);
  }
  
  // Generate summary
  const healthyServices = healthResults.filter(h => h.healthy).length;
  const passedTests = testResults.filter(t => t.passed).length;
  
  console.log('\n📋 Observability Test Summary');
  console.log('=' .repeat(50));
  console.log(`Service Health: ${healthyServices}/${SERVICES.length} services healthy`);
  console.log(`Observability Tests: ${passedTests}/${testResults.length} tests passed`);
  
  const overallHealth = (healthyServices / SERVICES.length) * 100;
  const testSuccess = (passedTests / testResults.length) * 100;
  
  console.log(`\nOverall Health: ${overallHealth.toFixed(1)}%`);
  console.log(`Test Success Rate: ${testSuccess.toFixed(1)}%`);
  
  if (overallHealth >= 80 && testSuccess >= 80) {
    console.log('\n🎉 Observability implementation is working well!');
  } else if (overallHealth >= 60 && testSuccess >= 60) {
    console.log('\n⚠️  Observability implementation has some issues but is partially functional');
  } else {
    console.log('\n❌ Observability implementation needs attention');
  }
  
  // Generate detailed report
  const report = {
    timestamp: new Date().toISOString(),
    summary: {
      healthyServices: `${healthyServices}/${SERVICES.length}`,
      passedTests: `${passedTests}/${testResults.length}`,
      overallHealth: `${overallHealth.toFixed(1)}%`,
      testSuccessRate: `${testSuccess.toFixed(1)}%`
    },
    serviceHealth: healthResults,
    observabilityTests: testResults,
    recommendations: generateRecommendations(healthResults, testResults)
  };
  
  await fs.writeFile('observability-test-report.json', JSON.stringify(report, null, 2));
  console.log('\n📄 Detailed report saved to: observability-test-report.json');
  
  console.log('\n🔗 Quick Access URLs:');
  console.log('   Grafana:      http://localhost:3000 (admin/admin)');
  console.log('   Prometheus:   http://localhost:9090');
  console.log('   Jaeger:       http://localhost:16686');
  console.log('   AlertManager: http://localhost:9093');
}

function generateRecommendations(healthResults: ServiceHealth[], testResults: ObservabilityTest[]): string[] {
  const recommendations: string[] = [];
  
  const unhealthyServices = healthResults.filter(h => !h.healthy);
  if (unhealthyServices.length > 0) {
    recommendations.push(`Check unhealthy services: ${unhealthyServices.map(s => s.service).join(', ')}`);
  }
  
  const failedTests = testResults.filter(t => !t.passed);
  if (failedTests.length > 0) {
    recommendations.push(`Address failed observability tests: ${failedTests.map(t => t.name).join(', ')}`);
  }
  
  if (healthResults.length === 0) {
    recommendations.push('Start the services using: docker-compose -f docker/docker-compose.yml up -d');
  }
  
  if (testResults.filter(t => t.name.includes('metrics')).some(t => !t.passed)) {
    recommendations.push('Verify Prometheus configuration and service metric endpoints');
  }
  
  if (testResults.find(t => t.name.includes('Jaeger'))?.passed === false) {
    recommendations.push('Check Jaeger configuration and OpenTelemetry instrumentation');
  }
  
  if (recommendations.length === 0) {
    recommendations.push('Observability implementation is working correctly!');
  }
  
  return recommendations;
}

// Run the test if this script is executed directly
if (require.main === module) {
  generateObservabilityReport().catch(console.error);
}

export { generateObservabilityReport, testServiceHealth, testServiceMetrics };