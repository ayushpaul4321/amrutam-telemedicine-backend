import { DatabaseConnection } from '@amrutam/utils';

export async function runAuditServiceMigrations(db: DatabaseConnection): Promise<void> {
  console.log('Running audit service migrations...');

  // Create audit_logs table with partitioning
  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id UUID NOT NULL,
      actor_id VARCHAR(255) NOT NULL,
      action VARCHAR(100) NOT NULL,
      resource VARCHAR(100) NOT NULL,
      resource_id VARCHAR(255) NOT NULL,
      old_values_encrypted TEXT,
      old_values_iv VARCHAR(32),
      old_values_tag VARCHAR(32),
      new_values_encrypted TEXT,
      new_values_iv VARCHAR(32),
      new_values_tag VARCHAR(32),
      ip_address INET,
      user_agent TEXT,
      session_id VARCHAR(255),
      correlation_id VARCHAR(255) NOT NULL,
      event_id VARCHAR(255),
      encrypted BOOLEAN DEFAULT true,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
      PRIMARY KEY (id, created_at)
    ) PARTITION BY RANGE (created_at)
  `);

  // Create security_audit_logs table with partitioning
  await db.query(`
    CREATE TABLE IF NOT EXISTS security_audit_logs (
      id UUID NOT NULL,
      event_type VARCHAR(50) NOT NULL,
      severity VARCHAR(20) NOT NULL,
      user_id UUID,
      ip_address INET,
      user_agent TEXT,
      path VARCHAR(500),
      method VARCHAR(10),
      encrypted_details TEXT,
      correlation_id UUID,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
      PRIMARY KEY (id, created_at)
    ) PARTITION BY RANGE (created_at)
  `);

  // Create indexes for audit_logs performance
  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs(actor_id);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_id ON audit_logs(resource_id);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_correlation_id ON audit_logs(correlation_id);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_event_id ON audit_logs(event_id);
  `);

  // Create composite indexes for common queries
  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created ON audit_logs(actor_id, created_at);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_created ON audit_logs(resource, created_at);
  `);

  // Create indexes for security_audit_logs performance
  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_event_type ON security_audit_logs(event_type);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_severity ON security_audit_logs(severity);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_user_id ON security_audit_logs(user_id);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_ip_address ON security_audit_logs(ip_address);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_created_at ON security_audit_logs(created_at);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_correlation_id ON security_audit_logs(correlation_id);
  `);

  // Composite indexes for security analysis
  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_type_severity ON security_audit_logs(event_type, severity);
  `);

  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_security_audit_logs_ip_created ON security_audit_logs(ip_address, created_at);
  `);

  // Create monthly partitions for 2024
  const partitions = [
    { name: 'audit_logs_y2024m01', start: '2024-01-01', end: '2024-02-01' },
    { name: 'audit_logs_y2024m02', start: '2024-02-01', end: '2024-03-01' },
    { name: 'audit_logs_y2024m03', start: '2024-03-01', end: '2024-04-01' },
    { name: 'audit_logs_y2024m04', start: '2024-04-01', end: '2024-05-01' },
    { name: 'audit_logs_y2024m05', start: '2024-05-01', end: '2024-06-01' },
    { name: 'audit_logs_y2024m06', start: '2024-06-01', end: '2024-07-01' },
    { name: 'audit_logs_y2024m07', start: '2024-07-01', end: '2024-08-01' },
    { name: 'audit_logs_y2024m08', start: '2024-08-01', end: '2024-09-01' },
    { name: 'audit_logs_y2024m09', start: '2024-09-01', end: '2024-10-01' },
    { name: 'audit_logs_y2024m10', start: '2024-10-01', end: '2024-11-01' },
    { name: 'audit_logs_y2024m11', start: '2024-11-01', end: '2024-12-01' },
    { name: 'audit_logs_y2024m12', start: '2024-12-01', end: '2025-01-01' },
    // 2025 partitions
    { name: 'audit_logs_y2025m01', start: '2025-01-01', end: '2025-02-01' },
    { name: 'audit_logs_y2025m02', start: '2025-02-01', end: '2025-03-01' },
    { name: 'audit_logs_y2025m03', start: '2025-03-01', end: '2025-04-01' },
    { name: 'audit_logs_y2025m04', start: '2025-04-01', end: '2025-05-01' },
    { name: 'audit_logs_y2025m05', start: '2025-05-01', end: '2025-06-01' },
    { name: 'audit_logs_y2025m06', start: '2025-06-01', end: '2025-07-01' },
    { name: 'audit_logs_y2025m07', start: '2025-07-01', end: '2025-08-01' },
    { name: 'audit_logs_y2025m08', start: '2025-08-01', end: '2025-09-01' },
    { name: 'audit_logs_y2025m09', start: '2025-09-01', end: '2025-10-01' },
    { name: 'audit_logs_y2025m10', start: '2025-10-01', end: '2025-11-01' },
    { name: 'audit_logs_y2025m11', start: '2025-11-01', end: '2025-12-01' },
    { name: 'audit_logs_y2025m12', start: '2025-12-01', end: '2026-01-01' },
  ];

  // Create partitions for audit_logs
  for (const partition of partitions) {
    await db.query(`
      CREATE TABLE IF NOT EXISTS ${partition.name} PARTITION OF audit_logs
      FOR VALUES FROM ('${partition.start}') TO ('${partition.end}')
    `);
  }

  // Create partitions for security_audit_logs
  for (const partition of partitions) {
    const securityPartitionName = partition.name.replace('audit_logs_', 'security_audit_logs_');
    await db.query(`
      CREATE TABLE IF NOT EXISTS ${securityPartitionName} PARTITION OF security_audit_logs
      FOR VALUES FROM ('${partition.start}') TO ('${partition.end}')
    `);
  }

  console.log('Audit service migrations completed successfully');
}