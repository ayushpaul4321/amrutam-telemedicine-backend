import { PoolClient } from 'pg';
import { DatabaseConfig } from '@amrutam/types';
export declare class DatabaseConnection {
    private pool;
    private static instance;
    private constructor();
    static getInstance(config?: DatabaseConfig): DatabaseConnection;
    getClient(): Promise<PoolClient>;
    query(text: string, params?: any[]): Promise<any>;
    transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T>;
    close(): Promise<void>;
    get poolInfo(): {
        totalCount: number;
        idleCount: number;
        waitingCount: number;
    };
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