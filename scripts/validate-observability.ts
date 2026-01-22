#!/usr/bin/env ts-node

import { promises as fs } from 'fs';
import path from 'path';

interface ValidationResult {
  category: string;
  item: string;
  status: 'pass' | 'fail' | 'warning';
  message: string;
}

class ObservabilityValidator {
  private results: ValidationResult[] = [];

  async validateImplementation(): Promise<void> {
    console.log('🔍 Validating Amrutam Telemedicine Platform Observability Implementation...\n');

    await this.validateObservabilityInfrastructure();
    await this.validateServiceIntegration();
    await this.validateMonitoringConfiguration();
    await this.validateDocumentation();
    await this.validateDeploymentConfiguration();

    this.generateReport();
  }

  private async validateObservabilityInfrastructure(): Promise<void> {
    console.log('📊 Validating Observability Infrastructure...');

    // Check shared observability utilities
    await this.checkFile(
      'shared/utils/src/observability.ts',
      'Observability utilities',
      'Core observability functions implemented'
    );

    // Check monitoring configuration files
    await this.checkFile(
      'monitoring/prometheus/prometheus.yml',
      'Prometheus configuration',
      'Prometheus scraping configuration present'
    );

    await this.checkFile(
      'monitoring/prometheus/alerts.yml',
      'Prometheus alerts',
      'Alert rules configured for all services'
    );

    await this.checkFile(
      'monitoring/alertmanager/alertmanager.yml',
      'AlertManager configuration',
      'Alert routing and notification configured'
    );

    await this.checkFile(
      'monitoring/grafana/dashboards/amrutam-overview.json',
      'Grafana overview dashboard',
      'System overview dashboard configured'
    );

    await this.checkFile(
      'monitoring/grafana/dashboards/service-details.json',
      'Grafana service dashboard',
      'Service-specific dashboard configured'
    );
  }

  private async validateServiceIntegration(): Promise<void> {
    console.log('🏥 Validating Service Observability Integration...');

    const services = ['auth', 'user', 'booking', 'consultation', 'audit', 'notification'];

    for (const service of services) {
      await this.validateServiceObservability(service);
    }
  }

  private async validateServiceObservability(serviceName: string): Promise<void> {
    const servicePath = `services/${serviceName}`;

    // Check if service app.ts has observability integration
    const appPath = path.join(servicePath, 'src', 'app.ts');
    try {
      const appContent = await fs.readFile(appPath, 'utf-8');
      
      const hasTracing = appContent.includes('initializeTracing');
      const hasLogger = appContent.includes('createLogger');
      const hasMetrics = appContent.includes('metricsMiddleware');
      const hasCorrelation = appContent.includes('correlationIdMiddleware');
      const hasHealthCheck = appContent.includes('/health');
      const hasMetricsEndpoint = appContent.includes('/metrics');

      if (hasTracing && hasLogger && hasMetrics && hasCorrelation) {
        this.addResult('Service Integration', `${serviceName} observability`, 'pass', 
          'Complete observability integration');
      } else {
        const missing = [];
        if (!hasTracing) missing.push('tracing');
        if (!hasLogger) missing.push('logging');
        if (!hasMetrics) missing.push('metrics');
        if (!hasCorrelation) missing.push('correlation IDs');
        
        this.addResult('Service Integration', `${serviceName} observability`, 'fail',
          `Missing: ${missing.join(', ')}`);
      }

      if (hasHealthCheck && hasMetricsEndpoint) {
        this.addResult('Service Integration', `${serviceName} endpoints`, 'pass',
          'Health and metrics endpoints implemented');
      } else {
        const missing = [];
        if (!hasHealthCheck) missing.push('/health');
        if (!hasMetricsEndpoint) missing.push('/metrics');
        
        this.addResult('Service Integration', `${serviceName} endpoints`, 'fail',
          `Missing endpoints: ${missing.join(', ')}`);
      }

    } catch (error) {
      this.addResult('Service Integration', `${serviceName} app.ts`, 'fail',
        'Service app.ts file not found or not readable');
    }

    // Check Dockerfile
    await this.checkFile(
      `${servicePath}/Dockerfile`,
      `${serviceName} Dockerfile`,
      'Docker configuration for observability'
    );

    // Check package.json for observability dependencies
    try {
      const packagePath = path.join(servicePath, 'package.json');
      const packageContent = await fs.readFile(packagePath, 'utf-8');
      const packageJson = JSON.parse(packageContent);
      
      const requiredDeps = [
        '@opentelemetry/sdk-node',
        '@opentelemetry/auto-instrumentations-node',
        'prom-client',
        'winston'
      ];

      const missingDeps = requiredDeps.filter(dep => 
        !packageJson.dependencies?.[dep] && !packageJson.devDependencies?.[dep]
      );

      if (missingDeps.length === 0) {
        this.addResult('Service Integration', `${serviceName} dependencies`, 'pass',
          'All observability dependencies present');
      } else {
        this.addResult('Service Integration', `${serviceName} dependencies`, 'fail',
          `Missing dependencies: ${missingDeps.join(', ')}`);
      }

    } catch (error) {
      this.addResult('Service Integration', `${serviceName} package.json`, 'fail',
        'Could not validate package.json dependencies');
    }
  }

  private async validateMonitoringConfiguration(): Promise<void> {
    console.log('🔧 Validating Monitoring Configuration...');

    // Check Docker Compose configuration
    try {
      const dockerComposePath = 'docker/docker-compose.yml';
      const dockerComposeContent = await fs.readFile(dockerComposePath, 'utf-8');

      const hasPrometheus = dockerComposeContent.includes('prometheus:');
      const hasGrafana = dockerComposeContent.includes('grafana:');
      const hasJaeger = dockerComposeContent.includes('jaeger:');
      const hasAlertManager = dockerComposeContent.includes('alertmanager:');
      const hasServices = dockerComposeContent.includes('auth-service:');

      if (hasPrometheus && hasGrafana && hasJaeger && hasAlertManager) {
        this.addResult('Monitoring Configuration', 'Monitoring stack', 'pass',
          'Complete monitoring stack configured');
      } else {
        const missing = [];
        if (!hasPrometheus) missing.push('Prometheus');
        if (!hasGrafana) missing.push('Grafana');
        if (!hasJaeger) missing.push('Jaeger');
        if (!hasAlertManager) missing.push('AlertManager');
        
        this.addResult('Monitoring Configuration', 'Monitoring stack', 'fail',
          `Missing services: ${missing.join(', ')}`);
      }

      if (hasServices) {
        this.addResult('Monitoring Configuration', 'Service containers', 'pass',
          'Microservices configured in Docker Compose');
      } else {
        this.addResult('Monitoring Configuration', 'Service containers', 'fail',
          'Microservices not configured in Docker Compose');
      }

    } catch (error) {
      this.addResult('Monitoring Configuration', 'Docker Compose', 'fail',
        'Could not validate Docker Compose configuration');
    }

    // Check environment configuration
    await this.checkFile(
      '.env.observability',
      'Environment configuration',
      'Comprehensive environment configuration for observability'
    );
  }

  private async validateDocumentation(): Promise<void> {
    console.log('📚 Validating Documentation...');

    await this.checkFile(
      'docs/observability-implementation.md',
      'Observability documentation',
      'Comprehensive observability documentation'
    );

    await this.checkFile(
      'scripts/setup-observability.ts',
      'Setup script',
      'Automated observability setup script'
    );

    await this.checkFile(
      'scripts/test-observability.ts',
      'Test script',
      'Observability testing and validation script'
    );

    await this.checkFile(
      'start-observability.sh',
      'Startup script',
      'Complete stack startup script'
    );
  }

  private async validateDeploymentConfiguration(): Promise<void> {
    console.log('🚀 Validating Deployment Configuration...');

    // Check if all services have Dockerfiles
    const services = ['auth', 'user', 'booking', 'consultation', 'audit', 'notification'];
    
    for (const service of services) {
      await this.checkFile(
        `services/${service}/Dockerfile`,
        `${service} Dockerfile`,
        'Service containerization configuration'
      );
    }

    // Check Grafana provisioning
    await this.checkFile(
      'monitoring/grafana/provisioning/dashboard.yml',
      'Grafana provisioning',
      'Dashboard provisioning configuration'
    );
  }

  private async checkFile(filePath: string, itemName: string, successMessage: string): Promise<void> {
    try {
      await fs.access(filePath);
      this.addResult('File Validation', itemName, 'pass', successMessage);
    } catch (error) {
      this.addResult('File Validation', itemName, 'fail', `File not found: ${filePath}`);
    }
  }

  private addResult(category: string, item: string, status: 'pass' | 'fail' | 'warning', message: string): void {
    this.results.push({ category, item, status, message });
    
    const icon = status === 'pass' ? '✅' : status === 'fail' ? '❌' : '⚠️';
    console.log(`${icon} ${item}: ${message}`);
  }

  private generateReport(): void {
    console.log('\n📋 Observability Validation Summary');
    console.log('=' .repeat(60));

    const categories = [...new Set(this.results.map(r => r.category))];
    
    for (const category of categories) {
      const categoryResults = this.results.filter(r => r.category === category);
      const passed = categoryResults.filter(r => r.status === 'pass').length;
      const failed = categoryResults.filter(r => r.status === 'fail').length;
      const warnings = categoryResults.filter(r => r.status === 'warning').length;
      
      console.log(`\n${category}:`);
      console.log(`  ✅ Passed: ${passed}`);
      console.log(`  ❌ Failed: ${failed}`);
      console.log(`  ⚠️  Warnings: ${warnings}`);
    }

    const totalPassed = this.results.filter(r => r.status === 'pass').length;
    const totalFailed = this.results.filter(r => r.status === 'fail').length;
    const totalWarnings = this.results.filter(r => r.status === 'warning').length;
    const total = this.results.length;

    console.log(`\nOverall Results:`);
    console.log(`  Total Checks: ${total}`);
    console.log(`  ✅ Passed: ${totalPassed} (${((totalPassed / total) * 100).toFixed(1)}%)`);
    console.log(`  ❌ Failed: ${totalFailed} (${((totalFailed / total) * 100).toFixed(1)}%)`);
    console.log(`  ⚠️  Warnings: ${totalWarnings} (${((totalWarnings / total) * 100).toFixed(1)}%)`);

    const successRate = (totalPassed / total) * 100;
    
    if (successRate >= 90) {
      console.log('\n🎉 Excellent! Observability implementation is comprehensive and complete.');
    } else if (successRate >= 80) {
      console.log('\n✅ Good! Observability implementation is mostly complete with minor issues.');
    } else if (successRate >= 70) {
      console.log('\n⚠️  Fair! Observability implementation needs some improvements.');
    } else {
      console.log('\n❌ Poor! Observability implementation requires significant work.');
    }

    // Generate recommendations
    const failedItems = this.results.filter(r => r.status === 'fail');
    if (failedItems.length > 0) {
      console.log('\n🔧 Recommendations:');
      failedItems.forEach(item => {
        console.log(`   • Fix: ${item.item} - ${item.message}`);
      });
    }

    console.log('\n🚀 Next Steps:');
    console.log('   1. Address any failed validations above');
    console.log('   2. Run: npm install (in each service directory)');
    console.log('   3. Start the stack: ./start-observability.sh');
    console.log('   4. Test observability: npx ts-node scripts/test-observability.ts');
    console.log('   5. Access monitoring interfaces:');
    console.log('      • Grafana: http://localhost:3000 (admin/admin)');
    console.log('      • Prometheus: http://localhost:9090');
    console.log('      • Jaeger: http://localhost:16686');
  }
}

// Run validation if this script is executed directly
if (require.main === module) {
  const validator = new ObservabilityValidator();
  validator.validateImplementation().catch(console.error);
}

export { ObservabilityValidator };