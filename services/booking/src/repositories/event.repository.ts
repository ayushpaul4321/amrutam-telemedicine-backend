import { PoolClient } from 'pg';
import { DatabaseConnection } from '@amrutam/utils';

export interface BookingEvent {
  id: string;
  eventType: string;
  aggregateId: string;
  aggregateType: string;
  eventData: any;
  metadata?: any;
  createdAt: Date;
  processedAt?: Date;
}

export class EventRepository {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  async create(
    eventType: string,
    aggregateId: string,
    aggregateType: string,
    eventData: any,
    metadata?: any,
    client?: PoolClient
  ): Promise<BookingEvent> {
    const executor = client || this.db;
    
    const query = `
      INSERT INTO booking_events (event_type, aggregate_id, aggregate_type, event_data, metadata)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, event_type, aggregate_id, aggregate_type, event_data, metadata, created_at, processed_at
    `;

    const values = [
      eventType,
      aggregateId,
      aggregateType,
      JSON.stringify(eventData),
      metadata ? JSON.stringify(metadata) : null
    ];

    const result = await executor.query(query, values);
    return this.mapRowToEvent(result.rows[0]);
  }

  async findUnprocessedEvents(limit: number = 100): Promise<BookingEvent[]> {
    const query = `
      SELECT id, event_type, aggregate_id, aggregate_type, event_data, metadata, created_at, processed_at
      FROM booking_events
      WHERE processed_at IS NULL
      ORDER BY created_at ASC
      LIMIT $1
    `;

    const result = await this.db.query(query, [limit]);
    return result.rows.map((row: any) => this.mapRowToEvent(row));
  }

  async findByAggregate(
    aggregateType: string,
    aggregateId: string,
    limit: number = 100
  ): Promise<BookingEvent[]> {
    const query = `
      SELECT id, event_type, aggregate_id, aggregate_type, event_data, metadata, created_at, processed_at
      FROM booking_events
      WHERE aggregate_type = $1 AND aggregate_id = $2
      ORDER BY created_at ASC
      LIMIT $3
    `;

    const result = await this.db.query(query, [aggregateType, aggregateId, limit]);
    return result.rows.map((row: any) => this.mapRowToEvent(row));
  }

  async findByEventType(
    eventType: string,
    limit: number = 100,
    offset: number = 0
  ): Promise<BookingEvent[]> {
    const query = `
      SELECT id, event_type, aggregate_id, aggregate_type, event_data, metadata, created_at, processed_at
      FROM booking_events
      WHERE event_type = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await this.db.query(query, [eventType, limit, offset]);
    return result.rows.map((row: any) => this.mapRowToEvent(row));
  }

  async markAsProcessed(eventId: string): Promise<boolean> {
    const query = `
      UPDATE booking_events
      SET processed_at = NOW()
      WHERE id = $1 AND processed_at IS NULL
    `;

    const result = await this.db.query(query, [eventId]);
    return result.rowCount > 0;
  }

  async markMultipleAsProcessed(eventIds: string[]): Promise<number> {
    if (eventIds.length === 0) return 0;

    const query = `
      UPDATE booking_events
      SET processed_at = NOW()
      WHERE id = ANY($1) AND processed_at IS NULL
    `;

    const result = await this.db.query(query, [eventIds]);
    return result.rowCount;
  }

  async deleteProcessedEvents(olderThanDays: number = 30): Promise<number> {
    const query = `
      DELETE FROM booking_events
      WHERE processed_at IS NOT NULL 
        AND processed_at < NOW() - INTERVAL '1 day' * $1
    `;

    const result = await this.db.query(query, [olderThanDays]);
    return result.rowCount;
  }

  async getEventStats(): Promise<{
    total: number;
    processed: number;
    unprocessed: number;
    oldestUnprocessed?: Date;
  }> {
    const query = `
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE processed_at IS NOT NULL) as processed,
        COUNT(*) FILTER (WHERE processed_at IS NULL) as unprocessed,
        MIN(created_at) FILTER (WHERE processed_at IS NULL) as oldest_unprocessed
      FROM booking_events
    `;

    const result = await this.db.query(query);
    const row = result.rows[0];

    return {
      total: parseInt(row.total),
      processed: parseInt(row.processed),
      unprocessed: parseInt(row.unprocessed),
      oldestUnprocessed: row.oldest_unprocessed ? new Date(row.oldest_unprocessed) : undefined
    };
  }

  private mapRowToEvent(row: any): BookingEvent {
    return {
      id: row.id,
      eventType: row.event_type,
      aggregateId: row.aggregate_id,
      aggregateType: row.aggregate_type,
      eventData: JSON.parse(row.event_data),
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
      createdAt: new Date(row.created_at),
      processedAt: row.processed_at ? new Date(row.processed_at) : undefined
    };
  }
}