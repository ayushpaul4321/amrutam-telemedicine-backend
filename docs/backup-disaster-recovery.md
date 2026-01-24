# Backup and Disaster Recovery Implementation

## Overview

This document describes the comprehensive backup and disaster recovery (DR) implementation for the Amrutam Telemedicine Platform. The system provides automated backups, WAL streaming for near-real-time recovery, cross-region replication, and comprehensive disaster recovery procedures.

## Architecture

### Components

1. **Backup Service** - Automated backup creation and management
2. **Disaster Recovery Service** - Failover orchestration and DR testing
3. **Primary Database** - Main PostgreSQL instance with WAL archiving
4. **Secondary Database** - Standby PostgreSQL instance for DR
5. **WAL Archive** - Write-Ahead Log storage for point-in-time recovery
6. **Cross-Region Storage** - Remote backup replication (MinIO/S3)
7. **Monitoring Stack** - Prometheus, Grafana, and alerting

### Recovery Objectives

- **RPO (Recovery Point Objective)**: 15 minutes
- **RTO (Recovery Time Objective)**: 60 minutes
- **Availability Target**: 99.95%

## Features

### Automated Backups

#### Full Backups
- **Schedule**: Daily at 2:00 AM UTC
- **Retention**: 30 days
- **Compression**: Level 9 (gzip)
- **Encryption**: AES-256 (optional)
- **Format**: PostgreSQL custom format

#### Incremental Backups
- **Schedule**: Hourly
- **Method**: WAL-based incremental backups
- **Retention**: 7 days (168 hours)
- **Compression**: Enabled

#### WAL Archiving
- **Mode**: Continuous archiving
- **Archive Command**: `cp %p /wal-archive/%f`
- **Timeout**: 5 minutes
- **Retention**: 7 days

### Cross-Region Replication

- **Primary Region**: us-east-1
- **Secondary Region**: us-west-2
- **Storage**: S3-compatible (MinIO for development)
- **Encryption**: In-transit and at-rest
- **Verification**: Checksum validation

### Disaster Recovery

#### Automatic Failover
- **Trigger**: Primary unhealthy for >5 minutes
- **Prerequisites**: Secondary healthy + RPO compliance
- **Process**: Automated promotion of secondary
- **Rollback**: Manual with documented procedures

#### Manual Failover
- **Use Cases**: Planned maintenance, complex failures
- **Safety**: Requires force flag for confirmation
- **Steps**: 7-step orchestrated process
- **Monitoring**: Real-time step tracking

### Testing and Validation

#### Automated Testing
- **Backup Tests**: Daily validation
- **Restore Tests**: Weekly simulation
- **Failover Tests**: Monthly simulation
- **Full DR Tests**: Quarterly end-to-end

#### Test Types
1. **Backup Validation**: Integrity and completeness
2. **Restore Simulation**: Test database restoration
3. **Failover Simulation**: Non-disruptive failover test
4. **Full DR Test**: Complete disaster recovery workflow

## Configuration

### Environment Variables

#### Database Configuration
```bash
DB_HOST=postgres-primary
DB_PORT=5432
DB_NAME=amrutam_telemedicine
DB_USER=postgres
DB_PASSWORD=password
DB_SSL=false
```

#### Backup Configuration
```bash
BACKUP_DIR=/backups
BACKUP_RETENTION_DAYS=30
BACKUP_COMPRESSION_LEVEL=9
BACKUP_ENCRYPTION_ENABLED=true
BACKUP_ENCRYPTION_KEY=your-32-char-encryption-key
```

#### WAL Configuration
```bash
WAL_ARCHIVE_DIR=/wal-archive
WAL_RETENTION_HOURS=168
```

#### Cross-Region Configuration
```bash
CROSS_REGION_ENABLED=true
CROSS_REGION_BUCKET=amrutam-backups-dr
CROSS_REGION_ENDPOINT=https://s3.amazonaws.com
CROSS_REGION_ACCESS_KEY=your-access-key
CROSS_REGION_SECRET_KEY=your-secret-key
```

#### Disaster Recovery Configuration
```bash
DR_RPO_MINUTES=15
DR_RTO_MINUTES=60
DR_AUTO_FAILOVER_ENABLED=false
DR_FAILOVER_THRESHOLD_MINUTES=5
DR_HEALTH_CHECK_INTERVAL_SECONDS=30
```

### PostgreSQL Configuration

#### Primary Database (postgresql-primary.conf)
```ini
# WAL Settings
wal_level = replica
archive_mode = on
archive_command = 'cp %p /var/lib/postgresql/wal-archive/%f'
archive_timeout = 300

# Replication Settings
max_wal_senders = 10
max_replication_slots = 10
wal_keep_segments = 32
```

#### Secondary Database (postgresql-secondary.conf)
```ini
# Hot Standby Settings
hot_standby = on
hot_standby_feedback = on

# Recovery Settings
restore_command = 'cp /var/lib/postgresql/wal-archive/%f %p'
standby_mode = on
primary_conninfo = 'host=postgres-primary port=5432 user=postgres'
```

## Usage

### Command Line Interface

The backup manager provides a comprehensive CLI for backup and DR operations:

```bash
# Create backups
./scripts/backup-manager.ts backup create --type full
./scripts/backup-manager.ts backup create --type incremental

# List backups
./scripts/backup-manager.ts backup list

# Restore from backup
./scripts/backup-manager.ts backup restore --id backup-id --mode latest

# Test backup restoration
./scripts/backup-manager.ts backup test --id backup-id

# Check DR status
./scripts/backup-manager.ts dr status

# Perform failover (requires --force)
./scripts/backup-manager.ts dr failover --reason "Primary failure" --force

# Test DR procedures
./scripts/backup-manager.ts dr test --type full-dr

# Generate runbook
./scripts/backup-manager.ts dr runbook
```

### REST API

The backup service exposes REST endpoints for integration:

#### Backup Endpoints
```bash
# Create backup
POST /api/backup/create
{
  "type": "full|incremental"
}

# Get backup status
GET /api/backup/status

# Restore from backup
POST /api/backup/restore
{
  "backupId": "backup-id",
  "options": {
    "targetTime": "2024-01-01T00:00:00Z",
    "recoveryMode": "point-in-time"
  }
}

# Test backup
POST /api/backup/test
{
  "backupId": "backup-id"
}
```

#### Disaster Recovery Endpoints
```bash
# Get DR status
GET /api/dr/status

# Perform failover
POST /api/dr/failover
{
  "reason": "Primary database failure",
  "force": true
}

# Test DR procedures
POST /api/dr/test
{
  "type": "backup|restore|failover|full-dr"
}

# Get runbook
GET /api/dr/runbook
```

### Docker Deployment

#### Start Backup and DR Services
```bash
# Start all services
docker-compose -f docker/backup-dr.yml up -d

# Start only backup service
docker-compose -f docker/backup-dr.yml up -d backup-service

# View logs
docker-compose -f docker/backup-dr.yml logs -f backup-service
```

#### Service Health Checks
```bash
# Check backup service health
curl http://localhost:3007/health

# Check metrics
curl http://localhost:3007/metrics
```

## Monitoring and Alerting

### Metrics

The system exposes Prometheus metrics for monitoring:

- `backup_total_count` - Total number of backups
- `backup_latest_age_seconds` - Age of latest backup
- `backup_wal_files_count` - Number of WAL files
- `backup_wal_size_bytes` - Total WAL archive size
- `dr_rpo_compliance` - RPO compliance status
- `dr_rto_compliance` - RTO compliance status
- `dr_primary_healthy` - Primary database health
- `dr_secondary_healthy` - Secondary database health
- `dr_failover_ready` - Failover readiness status

### Alerts

Critical alerts are configured for:

- **BackupMissing**: No backup in 24 hours
- **RPOViolation**: RPO compliance failure
- **RTOViolation**: RTO compliance failure
- **PrimaryDatabaseDown**: Primary database failure
- **SecondaryDatabaseDown**: Secondary database failure
- **FailoverNotReady**: System not ready for failover
- **ReplicationLag**: Database replication lag >5 minutes
- **DRTestOverdue**: No DR test in 7 days

### Dashboards

Grafana dashboards provide visualization for:

- Backup status and timeline
- Recovery objective compliance
- Database health status
- WAL archive growth
- Failover readiness
- Recent alerts and events

## Disaster Recovery Procedures

### Automatic Failover

When enabled, automatic failover triggers when:
1. Primary database health checks fail for >5 minutes
2. Secondary database is healthy
3. RPO compliance is maintained
4. No manual failover in progress

### Manual Failover Process

1. **Validate Secondary Readiness**
   - Check secondary database health
   - Verify data consistency and lag
   - Confirm backup compliance

2. **Stop Primary Connections**
   - Gracefully close application connections
   - Prevent new connections to primary

3. **Ensure Data Consistency**
   - Force WAL flush on primary
   - Verify all transactions committed

4. **Promote Secondary to Primary**
   - Execute PostgreSQL promotion
   - Update database configuration

5. **Update DNS and Load Balancer**
   - Point traffic to new primary
   - Update service discovery

6. **Validate New Primary**
   - Verify database health
   - Test read/write operations

7. **Start Application Services**
   - Restart services with new primary
   - Validate end-to-end functionality

### Rollback Procedures

If failover fails or needs reversal:

1. Stop secondary region services
2. Restore primary region database
3. Sync any data changes from secondary
4. Update DNS back to primary region
5. Restart primary region services
6. Validate primary region health

## Testing Procedures

### Backup Testing

#### Daily Backup Validation
```bash
# Automated via cron
0 3 * * * /scripts/backup-manager.ts backup test --id latest
```

#### Weekly Restore Testing
```bash
# Automated via cron
0 4 * * 0 /scripts/backup-manager.ts dr test --type restore
```

### Disaster Recovery Testing

#### Monthly Failover Testing
```bash
# Automated via cron
0 2 * * 1 /scripts/backup-manager.ts dr test --type failover
```

#### Quarterly Full DR Testing
```bash
# Manual execution recommended
/scripts/backup-manager.ts dr test --type full-dr
```

### Test Validation

Each test produces a detailed report including:
- Test duration and success status
- RPO and RTO measurements
- Issues identified
- Recommendations for improvement
- Compliance with objectives

## Security Considerations

### Encryption

- **Backup Encryption**: AES-256 encryption for backup files
- **WAL Encryption**: Encrypted WAL archive storage
- **Cross-Region**: Encrypted transmission and storage
- **Key Management**: Secure key storage and rotation

### Access Control

- **Service Accounts**: Dedicated accounts for backup operations
- **Network Security**: Restricted network access
- **Audit Logging**: All operations logged and monitored
- **Role-Based Access**: Granular permissions for operations

### Compliance

- **HIPAA**: Healthcare data protection compliance
- **SOC 2**: Security and availability controls
- **Audit Trails**: Immutable audit logs
- **Data Retention**: Compliant data retention policies

## Troubleshooting

### Common Issues

#### Backup Failures
```bash
# Check backup service logs
docker logs amrutam-backup-service

# Verify database connectivity
./scripts/backup-manager.ts backup list

# Test manual backup
./scripts/backup-manager.ts backup create --type full
```

#### Replication Issues
```bash
# Check replication status
docker exec postgres-primary psql -U postgres -c "SELECT * FROM pg_stat_replication;"

# Check WAL archive
ls -la /wal-archive/

# Verify secondary status
docker exec postgres-secondary psql -U postgres -c "SELECT pg_is_in_recovery();"
```

#### Failover Problems
```bash
# Check DR status
./scripts/backup-manager.ts dr status

# Validate secondary readiness
docker exec postgres-secondary pg_isready

# Review failover logs
docker logs amrutam-backup-service | grep failover
```

### Recovery Scenarios

#### Corrupted Backup
1. Identify corruption via checksum validation
2. Use previous backup for recovery
3. Apply WAL files for point-in-time recovery
4. Validate data integrity after recovery

#### Network Partition
1. Assess which region is accessible
2. Determine data consistency status
3. Promote accessible region if safe
4. Implement split-brain prevention

#### Complete Region Failure
1. Activate secondary region immediately
2. Restore from latest cross-region backup
3. Apply WAL files for minimal data loss
4. Validate all services operational

## Performance Optimization

### Backup Performance

- **Parallel Processing**: Multiple backup streams
- **Compression**: Balanced compression vs. speed
- **Network Optimization**: Dedicated backup network
- **Storage**: High-performance storage for backups

### Recovery Performance

- **Parallel Restore**: Multiple restore streams
- **SSD Storage**: Fast storage for recovery
- **Network Bandwidth**: Adequate bandwidth for transfers
- **Resource Allocation**: Dedicated recovery resources

## Maintenance

### Regular Tasks

#### Daily
- Monitor backup completion
- Verify WAL archiving
- Check alert status
- Review metrics dashboards

#### Weekly
- Test backup restoration
- Clean up old backups
- Review performance metrics
- Update documentation

#### Monthly
- Test failover procedures
- Review and update runbooks
- Analyze performance trends
- Conduct security review

#### Quarterly
- Full disaster recovery test
- Review and update procedures
- Capacity planning review
- Compliance audit

### Capacity Planning

- **Backup Storage**: Plan for 30-day retention
- **WAL Archive**: Plan for 7-day retention
- **Cross-Region**: Plan for full backup replication
- **Compute Resources**: Plan for failover capacity

## Conclusion

The backup and disaster recovery implementation provides comprehensive protection for the Amrutam Telemedicine Platform with:

- Automated backup and recovery procedures
- Near-real-time data protection via WAL streaming
- Cross-region replication for geographic redundancy
- Comprehensive testing and validation
- Detailed monitoring and alerting
- Clear procedures and documentation

This implementation ensures business continuity and data protection while meeting healthcare industry requirements for availability and compliance.