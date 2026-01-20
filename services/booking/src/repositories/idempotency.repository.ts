import { PoolClient } from 'pg';
import { DatabaseConnection } from '@amrutam/utils';
import { IdempotencyRecord, IdempotencyKeyExistsError } from '../types';

export class IdempotencyRepository {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  async create(
    key: string, 
    consultationId: string, 
    expirationHours: number = 24,
    client?: PoolClient
  ): Promise<IdempotencyRecord> {
    const executor = client || this.db;
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + expirationHours);

    const query = `
      INSERT INTO idempotency_keys (key, consultation_id, expires_at)
      VALUES ($1, $2, $3)
      RETURNING key, consultation_id, created_at, expires_at
    `;

    const values = [key, consultationId, expiresAt];

    try {
      const result = await executor.query(query, values);
      return this.mapRowToRecord(result.rows[0]);
    } catch (error: any) {
      if (error.code === '23505') { // Unique constraint violation
        // Key already exists, fetch the existing record
        const existing = await this.findByKey(key);
        if (existing && existing.expiresAt > new Date()) {
          throw new IdempotencyKeyExistsError(key, existing.consultationId);
        }
        // If expired, delete and retry
        await this.deleteByKey(key);
        const result = await executor.query(query, values);
        return this.mapRowToRecord(result.rows[0]);
      }
      throw error;
    }
  }

  async findByKey(key: string): Promise<IdempotencyRecord | null> {
    const query = `
      SELECT key, consultation_id, created_at, expires_at
      FROM idempotency_keys
      WHERE key = $1
    `;

    const result = await this.db.query(query, [key]);
    return result.rows.length > 0 ? this.mapRowToRecord(result.rows[0]) : null;
  }

  async findActiveByKey(key: string): Promise<IdempotencyRecord | null> {
    const query = `
      SELECT key, consultation_id, created_at, expires_at
      FROM idempotency_keys
      WHERE key = $1 AND expires_at > NOW()
    `;

    const result = await this.db.query(query, [key]);
    return result.rows.length > 0 ? this.mapRowToRecord(result.rows[0]) : null;
  }

  async deleteByKey(key: string): Promise<boolean> {
    const query = 'DELETE FROM idempotency_keys WHERE key = $1';
    const result = await this.db.query(query, [key]);
    return result.rowCount > 0;
  }

  async deleteExpired(): Promise<number> {
    const query = 'DELETE FROM idempotency_keys WHERE expires_at <= NOW()';
    const result = await this.db.query(query);
    return result.rowCount;
  }

  async findExpiredKeys(limit: number = 1000): Promise<string[]> {
    const query = `
      SELECT key
      FROM idempotency_keys
      WHERE expires_at <= NOW()
      LIMIT $1
    `;

    const result = await this.db.query(query, [limit]);
    return result.rows.map((row: any) => row.key);
  }

  async getStats(): Promise<{
    total: number;
    active: number;
    expired: number;
  }> {
    const query = `
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE expires_at > NOW()) as active,
        COUNT(*) FILTER (WHERE expires_at <= NOW()) as expired
      FROM idempotency_keys
    `;

    const result = await this.db.query(query);
    const row = result.rows[0];

    return {
      total: parseInt(row.total),
      active: parseInt(row.active),
      expired: parseInt(row.expired)
    };
  }

  private mapRowToRecord(row: any): IdempotencyRecord {
    return {
      key: row.key,
      consultationId: row.consultation_id,
      createdAt: new Date(row.created_at),
      expiresAt: new Date(row.expires_at)
    };
  }
}