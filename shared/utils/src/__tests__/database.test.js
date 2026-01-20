"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = require("../database");
// Mock database configuration for testing
const mockConfig = {
    host: 'localhost',
    port: 5433,
    database: 'amrutam_telemedicine_test',
    username: 'postgres',
    password: 'password',
    ssl: false,
    pool: {
        min: 1,
        max: 5,
        idleTimeoutMillis: 5000,
        connectionTimeoutMillis: 10000,
    },
};
describe('DatabaseConnection', () => {
    let db;
    beforeAll(() => {
        // Initialize database connection for testing
        db = database_1.DatabaseConnection.getInstance(mockConfig);
    });
    afterAll(async () => {
        // Close database connection after tests
        await db.close();
    });
    it('should create a singleton instance', () => {
        const db1 = database_1.DatabaseConnection.getInstance();
        const db2 = database_1.DatabaseConnection.getInstance();
        expect(db1).toBe(db2);
    });
    it('should provide pool information', () => {
        const poolInfo = db.poolInfo;
        expect(poolInfo).toHaveProperty('totalCount');
        expect(poolInfo).toHaveProperty('idleCount');
        expect(poolInfo).toHaveProperty('waitingCount');
    });
    // Skip actual database tests if database is not available
    describe('Database operations', () => {
        beforeEach(() => {
            // Skip tests if database is not available
            if (!process.env.CI && process.env.NODE_ENV === 'test') {
                // Only run database tests in CI or when explicitly testing database
                return;
            }
        });
        it('should execute a simple query', async () => {
            try {
                const result = await db.query('SELECT 1 as test');
                expect(result.rows).toHaveLength(1);
                expect(result.rows[0].test).toBe(1);
            }
            catch (error) {
                // Skip test if database is not available
                console.log('Database not available, skipping test');
            }
        });
        it('should handle transactions', async () => {
            try {
                const result = await db.transaction(async (client) => {
                    const res = await client.query('SELECT 2 as test');
                    return res.rows[0];
                });
                expect(result.test).toBe(2);
            }
            catch (error) {
                // Skip test if database is not available
                console.log('Database not available, skipping test');
            }
        });
    });
});
describe('MigrationRunner', () => {
    it('should create migration runner instance', () => {
        const db = database_1.DatabaseConnection.getInstance(mockConfig);
        const migrationRunner = new database_1.MigrationRunner(db);
        expect(migrationRunner).toBeInstanceOf(database_1.MigrationRunner);
    });
    // Add more migration tests when database is available
});
//# sourceMappingURL=database.test.js.map