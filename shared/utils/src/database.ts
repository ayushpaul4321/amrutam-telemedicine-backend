import { Pool, PoolClient, PoolConfig } from 'pg';
import { DatabaseConfig } from '@amrutam/types';
import { CircuitBreaker, CircuitBreakerRegistry } from './circuit-breaker';
import { RetryPolicy, RetryConditions } from './retry';

export interface DatabaseFailoverConfig {
  enabled: boolean;
  readReplicas?: string[]; // Array of read replica connection strings
  maxFailoverAttempts?: number;
  failoverDelay?: number;
}

export class DatabaseConnection {
  private pool: Pool;
  private readPools: Pool[] = [];
  private static instance: DatabaseConnection;
  private circuitBreaker: CircuitBreaker;
  private retryPolicy: RetryPolicy;
  private healthCheckInterval?: NodeJS.Timeout;
  private isHealthy = true;
  private failoverConfig: DatabaseFailoverConfig;
  private currentReadReplicaIndex = 0;

  private constructor(config: DatabaseConfig & { failover?: DatabaseFailoverConfig }) {
    this.failoverConfig = config.failover || { enabled: false };
    
    const poolConfig: PoolConfig = {
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.username,
      password: config.password,
      ssl: config.ssl,
      min: config.pool?.min || 2,
      max: config.pool?.max || 20,
      idleTimeoutMillis: config.pool?.idleTimeoutMillis || 10000,
      connectionTimeoutMillis: config.pool?.connectionTimeoutMillis || 30000,
      // Enhanced resilience settings
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      statement_timeout: 30000,
      query_timeout: 30000,
    };

    this.pool = new Pool(poolConfig);

    // Setup read replicas if failover is enabled
    if (this.failoverConfig.enabled && this.failoverConfig.readReplicas) {
      this.setupReadReplicas(config, this.failoverConfig.readReplicas);
    }

    // Initialize circuit breaker for database operations
    const registry = CircuitBreakerRegistry.getInstance();
    this.circuitBreaker = registry.getOrCreate('database', {
      failureThreshold: 5,
      resetTimeout: 30000,
      monitoringPeriod: 60000,
      successThreshold: 3,
      name: 'database'
    });

    // Initialize retry policy for database operations
    this.retryPolicy = new RetryPolicy({
      maxAttempts: 3,
      baseDelay: 100,
      maxDelay: 1000,
      backoffMultiplier: 2,
      jitter: true,
      retryCondition: RetryConditions.any(
        RetryConditions.networkErrors,
        RetryConditions.databaseErrors,
        RetryConditions.timeoutErrors
      ),
      onRetry: (error, attempt) => {
        console.warn(`Database operation retry attempt ${attempt}: ${error.message}`);
      }
    });

    // Handle pool errors with enhanced logging and failover
    this.pool.on('error', (err) => {
      console.error('Unexpected error on idle client', err);
      this.isHealthy = false;
      this.handleConnectionFailure(err);
    });

    this.pool.on('connect', () => {
      console.log('Database client connected');
      this.isHealthy = true;
    });

    this.pool.on('remove', () => {
      console.log('Database client removed');
    });

    // Start health check
    this.startHealthCheck();
  }

  private setupReadReplicas(config: DatabaseConfig, readReplicas: string[]): void {
    readReplicas.forEach((replicaUrl, index) => {
      try {
        // Parse replica URL and create pool config
        const url = new URL(replicaUrl);
        const replicaConfig: PoolConfig = {
          host: url.hostname,
          port: parseInt(url.port) || 5432,
          database: url.pathname.slice(1),
          user: url.username,
          password: url.password,
          ssl: config.ssl,
          min: Math.max(1, Math.floor((config.pool?.min || 2) / 2)),
          max: Math.max(2, Math.floor((config.pool?.max || 20) / 2)),
          idleTimeoutMillis: config.pool?.idleTimeoutMillis || 10000,
          connectionTimeoutMillis: config.pool?.connectionTimeoutMillis || 30000,
          keepAlive: true,
          keepAliveInitialDelayMillis: 10000,
          statement_timeout: 30000,
          query_timeout: 30000,
        };

        const readPool = new Pool(replicaConfig);
        
        readPool.on('error', (err) => {
          console.error(`Read replica ${index} error:`, err);
        });

        this.readPools.push(readPool);
        console.log(`Read replica ${index} configured: ${url.hostname}:${url.port}`);
      } catch (error) {
        console.error(`Failed to configure read replica ${index}:`, error);
      }
    });
  }

  private handleConnectionFailure(error: Error): void {
    console.error('Database connection failure detected:', error.message);
    
    if (this.failoverConfig.enabled) {
      console.log('Attempting database failover...');
      // In a real implementation, this would switch to a standby database
      // For now, we'll rely on the circuit breaker and retry logic
    }
  }

  private getNextReadReplica(): Pool | null {
    if (this.readPools.length === 0) {
      return null;
    }

    const replica = this.readPools[this.currentReadReplicaIndex];
    this.currentReadReplicaIndex = (this.currentReadReplicaIndex + 1) % this.readPools.length;
    return replica;
  }

  public static getInstance(config?: DatabaseConfig & { failover?: DatabaseFailoverConfig }): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      if (!config) {
        throw new Error('Database configuration is required for first initialization');
      }
      DatabaseConnection.instance = new DatabaseConnection(config);
    }
    return DatabaseConnection.instance;
  }

  public async getClient(): Promise<PoolClient> {
    return this.circuitBreaker.execute(async () => {
      return this.retryPolicy.execute(async () => {
        return this.pool.connect();
      });
    });
  }

  public async query(text: string, params?: any[]): Promise<any> {
    return this.circuitBreaker.execute(async () => {
      return this.retryPolicy.execute(async () => {
        const client = await this.pool.connect();
        try {
          const result = await client.query(text, params);
          return result;
        } finally {
          client.release();
        }
      });
    });
  }

  // Read-only query that can use read replicas
  public async readQuery(text: string, params?: any[]): Promise<any> {
    const readReplica = this.getNextReadReplica();
    
    if (readReplica && this.failoverConfig.enabled) {
      try {
        return await this.circuitBreaker.execute(async () => {
          return this.retryPolicy.execute(async () => {
            const client = await readReplica.connect();
            try {
              const result = await client.query(text, params);
              return result;
            } finally {
              client.release();
            }
          });
        });
      } catch (error) {
        console.warn('Read replica query failed, falling back to primary:', error);
        // Fall back to primary database
        return this.query(text, params);
      }
    }

    // Use primary database if no read replicas or failover disabled
    return this.query(text, params);
  }

  public async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    return this.circuitBreaker.execute(async () => {
      return this.retryPolicy.execute(async () => {
        const client = await this.pool.connect();
        try {
          await client.query('BEGIN');
          const result = await callback(client);
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      });
    });
  }

  private startHealthCheck(): void {
    this.healthCheckInterval = setInterval(async () => {
      try {
        await this.pool.query('SELECT 1');
        this.isHealthy = true;
        
        // Also check read replicas
        if (this.readPools.length > 0) {
          const replicaChecks = this.readPools.map(async (pool, index) => {
            try {
              await pool.query('SELECT 1');
              return { index, healthy: true };
            } catch (error) {
              console.warn(`Read replica ${index} health check failed:`, error);
              return { index, healthy: false };
            }
          });
          
          await Promise.all(replicaChecks);
        }
      } catch (error) {
        console.error('Database health check failed:', error);
        this.isHealthy = false;
        this.handleConnectionFailure(error as Error);
      }
    }, 30000); // Check every 30 seconds
  }

  public async healthCheck(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      this.isHealthy = true;
      return true;
    } catch (error) {
      console.error('Database health check failed:', error);
      this.isHealthy = false;
      return false;
    }
  }

  public getHealthStatus(): boolean {
    return this.isHealthy;
  }

  public async close(): Promise<void> {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
    
    // Close primary pool
    await this.pool.end();
    
    // Close read replica pools
    await Promise.all(this.readPools.map(pool => pool.end()));
  }

  public get poolInfo() {
    const primaryInfo = {
      totalCount: this.pool.totalCount,
      idleCount: this.pool.idleCount,
      waitingCount: this.pool.waitingCount,
    };

    const replicaInfo = this.readPools.map((pool, index) => ({
      index,
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount,
    }));

    return {
      primary: primaryInfo,
      readReplicas: replicaInfo,
      failoverEnabled: this.failoverConfig.enabled
    };
  }

  public getFailoverStatus(): any {
    return {
      enabled: this.failoverConfig.enabled,
      readReplicaCount: this.readPools.length,
      currentReadReplicaIndex: this.currentReadReplicaIndex,
      isHealthy: this.isHealthy
    };
  }
}

// Database migration interface
export interface Migration {
  id: string;
  name: string;
  up: (client: PoolClient) => Promise<void>;
  down: (client: PoolClient) => Promise<void>;
}

export class MigrationRunner {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  public async createMigrationsTable(): Promise<void> {
    const query = `
      CREATE TABLE IF NOT EXISTS migrations (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `;
    await this.db.query(query);
  }

  public async getExecutedMigrations(): Promise<string[]> {
    const result = await this.db.query('SELECT id FROM migrations ORDER BY executed_at');
    return result.rows.map((row: any) => row.id);
  }

  public async executeMigration(migration: Migration): Promise<void> {
    await this.db.transaction(async (client) => {
      await migration.up(client);
      await client.query(
        'INSERT INTO migrations (id, name) VALUES ($1, $2)',
        [migration.id, migration.name]
      );
    });
  }

  public async rollbackMigration(migration: Migration): Promise<void> {
    await this.db.transaction(async (client) => {
      await migration.down(client);
      await client.query('DELETE FROM migrations WHERE id = $1', [migration.id]);
    });
  }

  public async runMigrations(migrations: Migration[]): Promise<void> {
    await this.createMigrationsTable();
    const executedMigrations = await this.getExecutedMigrations();

    for (const migration of migrations) {
      if (!executedMigrations.includes(migration.id)) {
        console.log(`Running migration: ${migration.name}`);
        await this.executeMigration(migration);
        console.log(`Migration completed: ${migration.name}`);
      }
    }
  }
}