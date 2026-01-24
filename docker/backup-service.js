const express = require('express');
const { BackupService } = require('./shared/utils/dist/backup');
const { DisasterRecoveryService } = require('./shared/utils/dist/disaster-recovery');
const { DatabaseConnection } = require('./shared/utils/dist/database');

const app = express();
const port = process.env.PORT || 3007;

// Middleware
app.use(express.json());

// Configuration
const dbConfig = {
  host: process.env.DB_HOST || 'postgres-primary',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'amrutam_telemedicine',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  ssl: process.env.DB_SSL === 'true'
};

const backupConfig = {
  host: dbConfig.host,
  port: dbConfig.port,
  database: dbConfig.database,
  username: dbConfig.username,
  password: dbConfig.password,
  backupDir: process.env.BACKUP_DIR || '/backups',
  retentionDays: parseInt(process.env.BACKUP_RETENTION_DAYS || '30'),
  compressionLevel: parseInt(process.env.BACKUP_COMPRESSION_LEVEL || '9'),
  walArchiveDir: process.env.WAL_ARCHIVE_DIR || '/wal-archive',
  walRetentionHours: parseInt(process.env.WAL_RETENTION_HOURS || '168'),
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

const drConfig = {
  rpoMinutes: parseInt(process.env.DR_RPO_MINUTES || '15'),
  rtoMinutes: parseInt(process.env.DR_RTO_MINUTES || '60'),
  primaryRegion: process.env.DR_PRIMARY_REGION || 'us-east-1',
  secondaryRegion: process.env.DR_SECONDARY_REGION || 'us-west-2',
  autoFailoverEnabled: process.env.DR_AUTO_FAILOVER_ENABLED === 'true',
  failoverThresholdMinutes: parseInt(process.env.DR_FAILOVER_THRESHOLD_MINUTES || '5'),
  healthCheckIntervalSeconds: parseInt(process.env.DR_HEALTH_CHECK_INTERVAL_SECONDS || '30'),
  alertingEnabled: process.env.DR_ALERTING_ENABLED === 'true',
  escalationDelayMinutes: parseInt(process.env.DR_ESCALATION_DELAY_MINUTES || '15'),
  testScheduleCron: process.env.DR_TEST_SCHEDULE_CRON || '0 2 * * 0',
  testRetentionDays: parseInt(process.env.DR_TEST_RETENTION_DAYS || '90')
};

// Initialize services
let db, backupService, drService;

async function initializeServices() {
  try {
    console.log('Initializing backup and disaster recovery services...');
    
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

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const dbHealth = await db.healthCheck();
    const backupStatus = await backupService.getBackupStatus();
    const drStatus = await drService.getStatus();
    
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        database: dbHealth ? 'healthy' : 'unhealthy',
        backup: 'healthy',
        disasterRecovery: 'healthy'
      },
      metrics: {
        totalBackups: backupStatus.totalBackups,
        latestBackup: backupStatus.latestBackup?.timestamp,
        rpoCompliance: drStatus.rpoCompliance,
        rtoCompliance: drStatus.rtoCompliance
      }
    };
    
    const statusCode = dbHealth ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Backup endpoints
app.post('/api/backup/create', async (req, res) => {
  try {
    const { type = 'full' } = req.body;
    
    let metadata;
    if (type === 'full') {
      metadata = await backupService.createFullBackup();
    } else if (type === 'incremental') {
      metadata = await backupService.createIncrementalBackup();
    } else {
      return res.status(400).json({ error: 'Invalid backup type' });
    }
    
    res.json({ success: true, backup: metadata });
  } catch (error) {
    console.error('Backup creation failed:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/backup/status', async (req, res) => {
  try {
    const status = await backupService.getBackupStatus();
    res.json(status);
  } catch (error) {
    console.error('Failed to get backup status:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/backup/restore', async (req, res) => {
  try {
    const { backupId, options = {} } = req.body;
    
    if (!backupId) {
      return res.status(400).json({ error: 'Backup ID is required' });
    }
    
    await backupService.restoreFromBackup(backupId, options);
    res.json({ success: true, message: 'Restore completed successfully' });
  } catch (error) {
    console.error('Restore failed:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/backup/test', async (req, res) => {
  try {
    const { backupId } = req.body;
    
    if (!backupId) {
      return res.status(400).json({ error: 'Backup ID is required' });
    }
    
    const success = await backupService.testBackupRestoration(backupId);
    res.json({ success, message: success ? 'Test passed' : 'Test failed' });
  } catch (error) {
    console.error('Backup test failed:', error);
    res.status(500).json({ error: error.message });
  }
});

// Disaster Recovery endpoints
app.get('/api/dr/status', async (req, res) => {
  try {
    const status = await drService.getStatus();
    res.json(status);
  } catch (error) {
    console.error('Failed to get DR status:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/dr/failover', async (req, res) => {
  try {
    const { reason = 'Manual failover', force = false } = req.body;
    
    if (!force) {
      return res.status(400).json({ 
        error: 'Failover requires force=true parameter for safety' 
      });
    }
    
    const result = await drService.performFailover(reason);
    res.json({ success: result.success, result });
  } catch (error) {
    console.error('Failover failed:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/dr/test', async (req, res) => {
  try {
    const { type = 'full-dr' } = req.body;
    
    const result = await drService.testDisasterRecovery(type);
    res.json({ success: result.success, result });
  } catch (error) {
    console.error('DR test failed:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/dr/runbook', async (req, res) => {
  try {
    const runbook = drService.generateRunbook();
    res.type('text/plain').send(runbook);
  } catch (error) {
    console.error('Failed to generate runbook:', error);
    res.status(500).json({ error: error.message });
  }
});

// Metrics endpoint for Prometheus
app.get('/metrics', async (req, res) => {
  try {
    const backupStatus = await backupService.getBackupStatus();
    const drStatus = await drService.getStatus();
    
    const metrics = `
# HELP backup_total_count Total number of backups
# TYPE backup_total_count gauge
backup_total_count ${backupStatus.totalBackups}

# HELP backup_latest_age_seconds Age of latest backup in seconds
# TYPE backup_latest_age_seconds gauge
backup_latest_age_seconds ${backupStatus.latestBackup ? 
  Math.floor((Date.now() - new Date(backupStatus.latestBackup.timestamp).getTime()) / 1000) : -1}

# HELP backup_wal_files_count Number of WAL files
# TYPE backup_wal_files_count gauge
backup_wal_files_count ${backupStatus.walArchive.fileCount}

# HELP backup_wal_size_bytes Total size of WAL files in bytes
# TYPE backup_wal_size_bytes gauge
backup_wal_size_bytes ${backupStatus.walArchive.totalSize}

# HELP dr_rpo_compliance RPO compliance (1 = compliant, 0 = non-compliant)
# TYPE dr_rpo_compliance gauge
dr_rpo_compliance ${drStatus.rpoCompliance ? 1 : 0}

# HELP dr_rto_compliance RTO compliance (1 = compliant, 0 = non-compliant)
# TYPE dr_rto_compliance gauge
dr_rto_compliance ${drStatus.rtoCompliance ? 1 : 0}

# HELP dr_primary_healthy Primary database health (1 = healthy, 0 = unhealthy)
# TYPE dr_primary_healthy gauge
dr_primary_healthy ${drStatus.primaryHealthy ? 1 : 0}

# HELP dr_secondary_healthy Secondary database health (1 = healthy, 0 = unhealthy)
# TYPE dr_secondary_healthy gauge
dr_secondary_healthy ${drStatus.secondaryHealthy ? 1 : 0}

# HELP dr_failover_ready Failover readiness (1 = ready, 0 = not ready)
# TYPE dr_failover_ready gauge
dr_failover_ready ${drStatus.failoverReady ? 1 : 0}
`;
    
    res.type('text/plain').send(metrics);
  } catch (error) {
    console.error('Failed to generate metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, shutting down gracefully...');
  
  try {
    if (drService) await drService.shutdown();
    if (backupService) await backupService.shutdown();
    if (db) await db.close();
  } catch (error) {
    console.error('Error during shutdown:', error);
  }
  
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('Received SIGINT, shutting down gracefully...');
  
  try {
    if (drService) await drService.shutdown();
    if (backupService) await backupService.shutdown();
    if (db) await db.close();
  } catch (error) {
    console.error('Error during shutdown:', error);
  }
  
  process.exit(0);
});

// Start server
async function start() {
  await initializeServices();
  
  app.listen(port, () => {
    console.log(`Backup and Disaster Recovery service listening on port ${port}`);
  });
}

start().catch(error => {
  console.error('Failed to start service:', error);
  process.exit(1);
});