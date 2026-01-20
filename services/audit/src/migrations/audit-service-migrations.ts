import { DatabaseConnection } from '@amrutam/utils';

export async function runAuditServiceMigrations(db: DatabaseConnection): Promise<void> {
  console.log('Running audit service migrations...');

  // Create audit_logs table
  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id UUID PRIMARY KEY,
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
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Create indexes for performance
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

  // Create partitioning for large datasets (monthly partitions)
  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m01 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m02 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m03 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-03-01') TO ('2024-04-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m04 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-04-01') TO ('2024-05-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m05 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-05-01') TO ('2024-06-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m06 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-06-01') TO ('2024-07-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m07 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-07-01') TO ('2024-08-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m08 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-08-01') TO ('2024-09-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m09 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-09-01') TO ('2024-10-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m10 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-10-01') TO ('2024-11-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m11 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-11-01') TO ('2024-12-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2024m12 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');
  `);

  // Create 2025 partitions
  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m01 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m02 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m03 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m04 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m05 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m06 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m07 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m08 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m09 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m10 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m11 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_logs_y2025m12 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');
  `);

  console.log('Audit service migrations completed successfully');
}