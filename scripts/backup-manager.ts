#!/usr/bin/env ts-node

import { Command } from 'commander';
import * as dotenv from 'dotenv';
import { BackupService, BackupConfig } from '../shared/utils/src/backup';
import { DisasterRecoveryService, DisasterRecoveryConfig } from '../shared/utils/src/disaster-recovery';
import { DatabaseConnection } from '../shared/utils/src/database';
import { DatabaseConfig } from '@amrutam/types';

// Load environment variables
dotenv.config();

const program = new Command();

// Configuration
const dbConfig: DatabaseConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'amrutam_telemedicine',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  ssl: process.env.DB_SSL === 'true'
};

const backupConfig: BackupConfig = {
  host: dbConfig.host,
  port: dbConfig.port,
  database: dbConfig.database,
  username: dbConfig.username,
  password: dbConfig.password,
  backupDir: process.env.BACKUP_DIR || './backups',
  retentionDays: parseInt(process.env.BACKUP_RETENTION_DAYS || '30'),
  compressionLevel: parseInt(process.env.BACKUP_COMPRESSION_LEVEL || '9'),
  walArchiveDir: process.env.WAL_ARCHIVE_DIR || './wal-archive',
  walRetentionHours: parseInt(process.env.WAL_RETENTION_HOURS || '168'), // 7 days
  crossRegionEnabled: process.env.CROSS_REGION_ENABLED === 'true',
  crossRegionBucket: process.env.CROSS_REGION_BUCKET,
  crossRegionEndpoint: process.env.CROSS_REGION_ENDPOINT,
  crossRegionAccessKey: process.env.CROSS_REGION_ACCESS_KEY,
  crossRegionSecretKey: process.env.CROSS_REGION_SECRET_KEY,
  encryptionEnabled: process.env.BACKUP_ENCRYPTION_ENABLED === 'true',
  encryptionKey: process.env.BACKUP_ENCRYPTION_KEY,
  alertWebhook: process.env.BACKUP_ALERT_WEBHOOK,
  slackWebhook: process.env.BACKUP_SLACK_WEBHOOK
};

const drConfig: DisasterRecoveryConfig = {
  rpoMinutes: parseInt(process.env.DR_RPO_MINUTES || '15'),
  rtoMinutes: parseInt(process.env.DR_RTO_MINUTES || '60'),
  primaryRegion: process.env.DR_PRIMARY_REGION || 'us-east-1',
  secondaryRegion: process.env.DR_SECONDARY_REGION || 'us-west-2',
  autoFailoverEnabled: process.env.DR_AUTO_FAILOVER_ENABLED === 'true',
  failoverThresholdMinutes: parseInt(process.env.DR_FAILOVER_THRESHOLD_MINUTES || '5'),
  healthCheckIntervalSeconds: parseInt(process.env.DR_HEALTH_CHECK_INTERVAL_SECONDS || '30'),
  alertingEnabled: process.env.DR_ALERTING_ENABLED === 'true',
  escalationDelayMinutes: parseInt(process.env.DR_ESCALATION_DELAY_MINUTES || '15'),
  testScheduleCron: process.env.DR_TEST_SCHEDULE_CRON || '0 2 * * 0', // Weekly at 2 AM
  testRetentionDays: parseInt(process.env.DR_TEST_RETENTION_DAYS || '90')
};

// Initialize services
let db: DatabaseConnection;
let backupService: BackupService;
let drService: DisasterRecoveryService;

async function initializeServices(): Promise<void> {
  try {
    db = DatabaseConnection.getInstance(dbConfig);
    backupService = new BackupService(backupConfig, db);
    drService = new DisasterRecoveryService(drConfig, backupService, db);
    
    await backupService.initialize();
    await drService.initialize();
    
    console.log('Services initialized successfully');
  } catch (error) {
    console.error('Failed to initialize services:', error);
    process.exit(1);
  }
}

// Command definitions

program
  .name('backup-manager')
  .description('Amrutam Telemedicine Backup and Disaster Recovery Manager')
  .version('1.0.0');

// Backup commands
const backupCmd = program
  .command('backup')
  .description('Backup management commands');

backupCmd
  .command('create')
  .description('Create a new backup')
  .option('-t, --type <type>', 'Backup type (full|incremental)', 'full')
  .action(async (options) => {
    await initializeServices();
    
    try {
      console.log(`Creating ${options.type} backup...`);
      
      let metadata;
      if (options.type === 'full') {
        metadata = await backupService.createFullBackup();
      } else if (options.type === 'incremental') {
        metadata = await backupService.createIncrementalBackup();
      } else {
        throw new Error(`Invalid backup type: ${options.type}`);
      }
      
      console.log('Backup created successfully:');
      console.log(JSON.stringify(metadata, null, 2));
    } catch (error) {
      console.error('Backup creation failed:', error);
      process.exit(1);
    } finally {
      await cleanup();
    }
  });

backupCmd
  .command('list')
  .description('List available backups')
  .action(async () => {
    await initializeServices();
    
    try {
      const status = await backupService.getBackupStatus();
      
      console.log('Backup Status:');
      console.log(`Total Backups: ${status.totalBackups}`);
      console.log(`Latest Backup: ${status.latestBackup ? status.latestBackup.id : 'None'}`);
      console.log(`WAL Files: ${status.walArchive.fileCount}`);
      console.log(`WAL Size: ${(status.walArchive.totalSize / 1024 / 1024).toFixed(2)} MB`);
      console.log(`RPO: ${status.rpo} minutes`);
      console.log(`RTO: ${status.rto} minutes`);
    } catch (error) {
      console.error('Failed to list backups:', error);
      process.exit(1);
    } finally {
      await cleanup();
    }
  });

backupCmd
  .command('restore')
  .description('Restore from backup')
  .requiredOption('-i, --id <id>', 'Backup ID to restore from')
  .option('-t, --target-time <time>', 'Point-in-time recovery target (ISO 8601 format)')
  .option('-m, --mode <mode>', 'Recovery mode (immediate|point-in-time|latest)', 'latest')
  .option('--validate-only', 'Only validate backup without restoring')
  .action(async (options) => {
    await initializeServices();
    
    try {
      console.log(`Restoring from backup: ${options.id}`);
      
      const recoveryOptions = {
        targetTime: options.targetTime ? new Date(options.targetTime) : undefined,
        recoveryMode: options.mode as 'immediate' | 'point-in-time' | 'latest',
        validateOnly: options.validateOnly
      };
      
      await backupService.restoreFromBackup(options.id, recoveryOptions);
      
      if (options.validateOnly) {
        console.log('Backup validation completed successfully');
      } else {
        console.log('Restore completed successfully');
      }
    } catch (error) {
      console.error('Restore failed:', error);
      process.exit(1);
    } finally {
      await cleanup();
    }
  });

backupCmd
  .command('test')
  .description('Test backup restoration')
  .requiredOption('-i, --id <id>', 'Backup ID to test')
  .action(async (options) => {
    await initializeServices();
    
    try {
      console.log(`Testing backup restoration: ${options.id}`);
      
      const success = await backupService.testBackupRestoration(options.id);
      
      if (success) {
        console.log('Backup restoration test PASSED');
      } else {
        console.log('Backup restoration test FAILED');
        process.exit(1);
      }
    } catch (error) {
      console.error('Backup test failed:', error);
      process.exit(1);
    } finally {
      await cleanup();
    }
  });

// Disaster Recovery commands
const drCmd = program
  .command('dr')
  .description('Disaster recovery management commands');

drCmd
  .command('status')
  .description('Get disaster recovery status')
  .action(async () => {
    await initializeServices();
    
    try {
      const status = await drService.getStatus();
      
      console.log('Disaster Recovery Status:');
      console.log(`Primary Healthy: ${status.primaryHealthy ? 'YES' : 'NO'}`);
      console.log(`Secondary Healthy: ${status.secondaryHealthy ? 'YES' : 'NO'}`);
      console.log(`RPO Compliance: ${status.rpoCompliance ? 'YES' : 'NO'}`);
      console.log(`RTO Compliance: ${status.rtoCompliance ? 'YES' : 'NO'}`);
      console.log(`Failover Ready: ${status.failoverReady ? 'YES' : 'NO'}`);
      
      if (status.lastBackup) {
        console.log(`Last Backup: ${status.lastBackup.id} (${status.lastBackup.timestamp})`);
      }
      
      if (status.lastTestResult) {
        console.log(`Last Test: ${status.lastTestResult.success ? 'PASSED' : 'FAILED'} (${status.lastTestResult.timestamp})`);
      }
    } catch (error) {
      console.error('Failed to get DR status:', error);
      process.exit(1);
    } finally {
      await cleanup();
    }
  });

drCmd
  .command('failover')
  .description('Perform failover to secondary region')
  .option('-r, --reason <reason>', 'Reason for failover', 'Manual failover')
  .option('--force', 'Force failover even if conditions are not met')
  .action(async (options) => {
    await initializeServices();
    
    try {
      console.log('WARNING: This will perform a failover to the secondary region!');
      console.log('This operation will cause downtime and should only be used in emergencies.');
      
      if (!options.force) {
        // In a real implementation, you'd prompt for confirmation
        console.log('Use --force flag to proceed with failover');
        return;
      }
      
      console.log(`Performing failover: ${options.reason}`);
      
      const result = await drService.performFailover(options.reason);
      
      if (result.success) {
        console.log(`Failover completed successfully in ${result.duration}ms`);
        console.log('Steps completed:');
        result.steps.forEach(step => {
          console.log(`  - ${step.step}: ${step.status} (${step.duration}ms)`);
        });
      } else {
        console.log('Failover failed');
        process.exit(1);
      }
    } catch (error) {
      console.error('Failover failed:', error);
      process.exit(1);
    } finally {
      await cleanup();
    }
  });

drCmd
  .command('test')
  .description('Test disaster recovery procedures')
  .option('-t, --type <type>', 'Test type (backup|restore|failover|full-dr)', 'full-dr')
  .action(async (options) => {
    await initializeServices();
    
    try {
      console.log(`Running disaster recovery test: ${options.type}`);
      
      const result = await drService.testDisasterRecovery(options.type);
      
      console.log(`Test ${result.success ? 'PASSED' : 'FAILED'}`);
      console.log(`Duration: ${result.duration}ms`);
      console.log(`RPO Achieved: ${result.rpoAchieved} minutes`);
      console.log(`RTO Achieved: ${result.rtoAchieved} minutes`);
      
      if (result.issues.length > 0) {
        console.log('Issues:');
        result.issues.forEach(issue => console.log(`  - ${issue}`));
      }
      
      if (result.recommendations.length > 0) {
        console.log('Recommendations:');
        result.recommendations.forEach(rec => console.log(`  - ${rec}`));
      }
      
      if (!result.success) {
        process.exit(1);
      }
    } catch (error) {
      console.error('DR test failed:', error);
      process.exit(1);
    } finally {
      await cleanup();
    }
  });

drCmd
  .command('runbook')
  .description('Generate disaster recovery runbook')
  .action(async () => {
    await initializeServices();
    
    try {
      const runbook = drService.generateRunbook();
      console.log(runbook);
    } catch (error) {
      console.error('Failed to generate runbook:', error);
      process.exit(1);
    } finally {
      await cleanup();
    }
  });

// Monitoring commands
const monitorCmd = program
  .command('monitor')
  .description('Monitoring and alerting commands');

monitorCmd
  .command('start')
  .description('Start backup and DR monitoring')
  .action(async () => {
    await initializeServices();
    
    console.log('Starting backup and disaster recovery monitoring...');
    console.log('Press Ctrl+C to stop monitoring');
    
    // Keep the process running
    process.on('SIGINT', async () => {
      console.log('\nShutting down monitoring...');
      await cleanup();
      process.exit(0);
    });
    
    // Keep alive
    setInterval(() => {
      // Monitoring is handled by the services themselves
    }, 60000);
  });

// Utility functions
async function cleanup(): Promise<void> {
  try {
    if (drService) {
      await drService.shutdown();
    }
    if (backupService) {
      await backupService.shutdown();
    }
    if (db) {
      await db.close();
    }
  } catch (error) {
    console.error('Cleanup error:', error);
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', async (error) => {
  console.error('Uncaught exception:', error);
  await cleanup();
  process.exit(1);
});

process.on('unhandledRejection', async (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
  await cleanup();
  process.exit(1);
});

// Parse command line arguments
program.parse();