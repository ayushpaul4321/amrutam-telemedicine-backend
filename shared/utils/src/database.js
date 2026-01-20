"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MigrationRunner = exports.DatabaseConnection = void 0;
const pg_1 = require("pg");
class DatabaseConnection {
    constructor(config) {
        const poolConfig = {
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
        };
        this.pool = new pg_1.Pool(poolConfig);
        // Handle pool errors
        this.pool.on('error', (err) => {
            console.error('Unexpected error on idle client', err);
            process.exit(-1);
        });
    }
    static getInstance(config) {
        if (!DatabaseConnection.instance) {
            if (!config) {
                throw new Error('Database configuration is required for first initialization');
            }
            DatabaseConnection.instance = new DatabaseConnection(config);
        }
        return DatabaseConnection.instance;
    }
    async getClient() {
        return this.pool.connect();
    }
    async query(text, params) {
        const client = await this.getClient();
        try {
            const result = await client.query(text, params);
            return result;
        }
        finally {
            client.release();
        }
    }
    async transaction(callback) {
        const client = await this.getClient();
        try {
            await client.query('BEGIN');
            const result = await callback(client);
            await client.query('COMMIT');
            return result;
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    }
    async close() {
        await this.pool.end();
    }
    get poolInfo() {
        return {
            totalCount: this.pool.totalCount,
            idleCount: this.pool.idleCount,
            waitingCount: this.pool.waitingCount,
        };
    }
}
exports.DatabaseConnection = DatabaseConnection;
class MigrationRunner {
    constructor(db) {
        this.db = db;
    }
    async createMigrationsTable() {
        const query = `
      CREATE TABLE IF NOT EXISTS migrations (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `;
        await this.db.query(query);
    }
    async getExecutedMigrations() {
        const result = await this.db.query('SELECT id FROM migrations ORDER BY executed_at');
        return result.rows.map((row) => row.id);
    }
    async executeMigration(migration) {
        await this.db.transaction(async (client) => {
            await migration.up(client);
            await client.query('INSERT INTO migrations (id, name) VALUES ($1, $2)', [migration.id, migration.name]);
        });
    }
    async rollbackMigration(migration) {
        await this.db.transaction(async (client) => {
            await migration.down(client);
            await client.query('DELETE FROM migrations WHERE id = $1', [migration.id]);
        });
    }
    async runMigrations(migrations) {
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
exports.MigrationRunner = MigrationRunner;
//# sourceMappingURL=database.js.map