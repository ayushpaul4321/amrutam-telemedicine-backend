import { PoolClient } from 'pg';
import { DatabaseConfig } from '@amrutam/types';
export interface DatabaseFailoverConfig {
    enabled: boolean;
    readReplicas?: string[];
    maxFailoverAttempts?: number;
    failoverDelay?: number;
}
export declare class DatabaseConnection {
    private pool;
    private readPools;
    private static instance;
    private circuitBreaker;
    private retryPolicy;
    private healthCheckInterval?;
    private isHealthy;
    private failoverConfig;
    private currentReadReplicaIndex;
    private constructor();
    private setupReadReplicas;
    private handleConnectionFailure;
    private getNextReadReplica;
    static getInstance(config?: DatabaseConfig & {
        failover?: DatabaseFailoverConfig;
    }): DatabaseConnection;
    getClient(): Promise<PoolClient>;
    query(text: string, params?: any[]): Promise<any>;
    readQuery(text: string, params?: any[]): Promise<any>;
    transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T>;
    private startHealthCheck;
    healthCheck(): Promise<boolean>;
    getHealthStatus(): boolean;
    close(): Promise<void>;
    get poolInfo(): {
        primary: {
            totalCount: number;
            idleCount: number;
            waitingCount: number;
        };
        readReplicas: {
            index: number;
            totalCount: number;
            idleCount: number;
            waitingCount: number;
        }[];
        failoverEnabled: boolean;
    };
    getFailoverStatus(): any;
}
export interface Migration {
    id: string;
    name: string;
    up: (client: PoolClient) => Promise<void>;
    down: (client: PoolClient) => Promise<void>;
}
export declare class MigrationRunner {
    private db;
    constructor(db: DatabaseConnection);
    createMigrationsTable(): Promise<void>;
    getExecutedMigrations(): Promise<string[]>;
    executeMigration(migration: Migration): Promise<void>;
    rollbackMigration(migration: Migration): Promise<void>;
    runMigrations(migrations: Migration[]): Promise<void>;
}
//# sourceMappingURL=database.d.ts.map