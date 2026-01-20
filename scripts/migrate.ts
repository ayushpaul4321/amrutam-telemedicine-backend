#!/usr/bin/env ts-node

import { DatabaseConnection, MigrationRunner, allMigrations, ConfigHelper } from '@amrutam/utils';

async function runMigrations() {
  console.log('Starting database migrations...');
  
  try {
    // Get database configuration
    const dbConfig = ConfigHelper.getDatabaseConfig();
    console.log(`Connecting to database: ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);
    
    // Initialize database connection
    const db = DatabaseConnection.getInstance(dbConfig);
    
    // Create migration runner
    const migrationRunner = new MigrationRunner(db);
    
    // Run all migrations
    await migrationRunner.runMigrations(allMigrations);
    
    console.log('All migrations completed successfully!');
    
    // Display pool info
    console.log('Database pool info:', db.poolInfo);
    
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

async function rollbackMigration(migrationId: string) {
  console.log(`Rolling back migration: ${migrationId}`);
  
  try {
    const dbConfig = ConfigHelper.getDatabaseConfig();
    const db = DatabaseConnection.getInstance(dbConfig);
    const migrationRunner = new MigrationRunner(db);
    
    const migration = allMigrations.find(m => m.id === migrationId);
    if (!migration) {
      throw new Error(`Migration ${migrationId} not found`);
    }
    
    await migrationRunner.rollbackMigration(migration);
    console.log(`Migration ${migrationId} rolled back successfully!`);
    
  } catch (error) {
    console.error('Rollback failed:', error);
    process.exit(1);
  }
}

async function showMigrationStatus() {
  console.log('Checking migration status...');
  
  try {
    const dbConfig = ConfigHelper.getDatabaseConfig();
    const db = DatabaseConnection.getInstance(dbConfig);
    const migrationRunner = new MigrationRunner(db);
    
    await migrationRunner.createMigrationsTable();
    const executedMigrations = await migrationRunner.getExecutedMigrations();
    
    console.log('\nMigration Status:');
    console.log('================');
    
    for (const migration of allMigrations) {
      const status = executedMigrations.includes(migration.id) ? '✅ EXECUTED' : '❌ PENDING';
      console.log(`${migration.id}: ${migration.name} - ${status}`);
    }
    
    console.log(`\nTotal migrations: ${allMigrations.length}`);
    console.log(`Executed: ${executedMigrations.length}`);
    console.log(`Pending: ${allMigrations.length - executedMigrations.length}`);
    
  } catch (error) {
    console.error('Status check failed:', error);
    process.exit(1);
  }
}

// Command line interface
const command = process.argv[2];
const arg = process.argv[3];

switch (command) {
  case 'up':
    runMigrations().then(() => process.exit(0));
    break;
  case 'down':
    if (!arg) {
      console.error('Please provide migration ID to rollback');
      process.exit(1);
    }
    rollbackMigration(arg).then(() => process.exit(0));
    break;
  case 'status':
    showMigrationStatus().then(() => process.exit(0));
    break;
  default:
    console.log('Usage:');
    console.log('  npm run migrate up     - Run all pending migrations');
    console.log('  npm run migrate down <id> - Rollback specific migration');
    console.log('  npm run migrate status  - Show migration status');
    process.exit(1);
}