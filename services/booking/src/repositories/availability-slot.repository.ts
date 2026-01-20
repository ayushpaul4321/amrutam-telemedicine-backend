import { PoolClient } from 'pg';
import { DatabaseConnection } from '@amrutam/utils';
import { AvailabilitySlot } from '@amrutam/types';
import { 
  CreateAvailabilitySlotRequest, 
  UpdateAvailabilitySlotRequest, 
  AvailabilityQueryRequest,
  OptimisticLockError,
  BookingStats
} from '../types';

export class AvailabilitySlotRepository {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  async create(request: CreateAvailabilitySlotRequest): Promise<AvailabilitySlot> {
    const query = `
      INSERT INTO availability_slots (doctor_id, start_time, end_time, status)
      VALUES ($1, $2, $3, $4)
      RETURNING id, doctor_id, start_time, end_time, status, version, created_at
    `;

    const values = [
      request.doctorId,
      request.startTime,
      request.endTime,
      request.status || 'AVAILABLE'
    ];

    const result = await this.db.query(query, values);
    return this.mapRowToSlot(result.rows[0]);
  }

  async findById(id: string): Promise<AvailabilitySlot | null> {
    const query = `
      SELECT id, doctor_id, start_time, end_time, status, version, created_at
      FROM availability_slots
      WHERE id = $1
    `;

    const result = await this.db.query(query, [id]);
    return result.rows.length > 0 ? this.mapRowToSlot(result.rows[0]) : null;
  }

  async findByIdForUpdate(id: string, client: PoolClient): Promise<AvailabilitySlot | null> {
    const query = `
      SELECT id, doctor_id, start_time, end_time, status, version, created_at
      FROM availability_slots
      WHERE id = $1
      FOR UPDATE
    `;

    const result = await client.query(query, [id]);
    return result.rows.length > 0 ? this.mapRowToSlot(result.rows[0]) : null;
  }

  async findAvailableSlots(request: AvailabilityQueryRequest): Promise<{
    slots: AvailabilitySlot[];
    total: number;
  }> {
    let whereConditions = ['start_time >= $1', 'end_time <= $2'];
    let values: any[] = [request.startDate, request.endDate];
    let paramIndex = 3;

    if (request.doctorId) {
      whereConditions.push(`doctor_id = $${paramIndex}`);
      values.push(request.doctorId);
      paramIndex++;
    }

    if (request.status) {
      whereConditions.push(`status = $${paramIndex}`);
      values.push(request.status);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');
    
    // Count query
    const countQuery = `
      SELECT COUNT(*) as total
      FROM availability_slots
      WHERE ${whereClause}
    `;

    // Data query with pagination
    const offset = (request.page! - 1) * request.limit!;
    const dataQuery = `
      SELECT id, doctor_id, start_time, end_time, status, version, created_at
      FROM availability_slots
      WHERE ${whereClause}
      ORDER BY start_time ASC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, values),
      this.db.query(dataQuery, [...values, request.limit, offset])
    ]);

    return {
      slots: dataResult.rows.map((row: any) => this.mapRowToSlot(row)),
      total: parseInt(countResult.rows[0].total)
    };
  }

  async findByDoctorAndTimeRange(
    doctorId: string, 
    startTime: Date, 
    endTime: Date
  ): Promise<AvailabilitySlot[]> {
    const query = `
      SELECT id, doctor_id, start_time, end_time, status, version, created_at
      FROM availability_slots
      WHERE doctor_id = $1 
        AND (
          (start_time <= $2 AND end_time > $2) OR
          (start_time < $3 AND end_time >= $3) OR
          (start_time >= $2 AND end_time <= $3)
        )
      ORDER BY start_time ASC
    `;

    const result = await this.db.query(query, [doctorId, startTime, endTime]);
    return result.rows.map((row: any) => this.mapRowToSlot(row));
  }

  async updateWithOptimisticLock(
    id: string, 
    request: UpdateAvailabilitySlotRequest,
    client?: PoolClient
  ): Promise<AvailabilitySlot> {
    const executor = client || this.db;
    
    const query = `
      UPDATE availability_slots
      SET status = COALESCE($1, status),
          version = version + 1
      WHERE id = $2 AND version = $3
      RETURNING id, doctor_id, start_time, end_time, status, version, created_at
    `;

    const values = [request.status, id, request.version];
    const result = await executor.query(query, values);

    if (result.rows.length === 0) {
      throw new OptimisticLockError('availability_slot', id);
    }

    return this.mapRowToSlot(result.rows[0]);
  }

  async getBookingStats(doctorId?: string, startDate?: Date, endDate?: Date): Promise<BookingStats> {
    let whereConditions = ['1=1'];
    let values: any[] = [];
    let paramIndex = 1;

    if (doctorId) {
      whereConditions.push(`doctor_id = $${paramIndex}`);
      values.push(doctorId);
      paramIndex++;
    }

    if (startDate) {
      whereConditions.push(`start_time >= $${paramIndex}`);
      values.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      whereConditions.push(`end_time <= $${paramIndex}`);
      values.push(endDate);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');

    const query = `
      SELECT 
        COUNT(*) as total_slots,
        COUNT(*) FILTER (WHERE status = 'AVAILABLE') as available_slots,
        COUNT(*) FILTER (WHERE status = 'BOOKED') as booked_slots,
        COUNT(*) FILTER (WHERE status = 'BLOCKED') as blocked_slots
      FROM availability_slots
      WHERE ${whereClause}
    `;

    const result = await this.db.query(query, values);
    const row = result.rows[0];

    return {
      totalSlots: parseInt(row.total_slots),
      availableSlots: parseInt(row.available_slots),
      bookedSlots: parseInt(row.booked_slots),
      blockedSlots: parseInt(row.blocked_slots)
    };
  }

  async deleteById(id: string): Promise<boolean> {
    const query = 'DELETE FROM availability_slots WHERE id = $1';
    const result = await this.db.query(query, [id]);
    return result.rowCount > 0;
  }

  async findConflictingSlots(
    doctorId: string, 
    startTime: Date, 
    endTime: Date, 
    excludeId?: string
  ): Promise<AvailabilitySlot[]> {
    let query = `
      SELECT id, doctor_id, start_time, end_time, status, version, created_at
      FROM availability_slots
      WHERE doctor_id = $1 
        AND (
          (start_time < $3 AND end_time > $2)
        )
    `;
    
    let values: any[] = [doctorId, startTime, endTime];

    if (excludeId) {
      query += ' AND id != $4';
      values.push(excludeId);
    }

    query += ' ORDER BY start_time ASC';

    const result = await this.db.query(query, values);
    return result.rows.map((row: any) => this.mapRowToSlot(row));
  }

  private mapRowToSlot(row: any): AvailabilitySlot {
    return {
      id: row.id,
      doctorId: row.doctor_id,
      startTime: new Date(row.start_time),
      endTime: new Date(row.end_time),
      status: row.status,
      version: row.version,
      createdAt: new Date(row.created_at)
    };
  }
}