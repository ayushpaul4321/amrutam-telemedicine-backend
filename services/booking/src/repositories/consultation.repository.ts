import { PoolClient } from 'pg';
import { DatabaseConnection } from '@amrutam/utils';
import { Consultation } from '@amrutam/types';
import { CreateBookingRequest, CancelBookingRequest } from '../types';

export class ConsultationRepository {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  async create(request: CreateBookingRequest, client: PoolClient): Promise<Consultation> {
    const query = `
      INSERT INTO consultations (patient_id, doctor_id, slot_id, scheduled_at, notes)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
    `;

    const values = [
      request.patientId,
      request.doctorId,
      request.slotId,
      request.scheduledAt,
      request.notes || null
    ];

    const result = await client.query(query, values);
    return this.mapRowToConsultation(result.rows[0]);
  }

  async findById(id: string): Promise<Consultation | null> {
    const query = `
      SELECT id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
      FROM consultations
      WHERE id = $1
    `;

    const result = await this.db.query(query, [id]);
    return result.rows.length > 0 ? this.mapRowToConsultation(result.rows[0]) : null;
  }

  async findBySlotId(slotId: string): Promise<Consultation | null> {
    const query = `
      SELECT id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
      FROM consultations
      WHERE slot_id = $1
    `;

    const result = await this.db.query(query, [slotId]);
    return result.rows.length > 0 ? this.mapRowToConsultation(result.rows[0]) : null;
  }

  async findByPatient(
    patientId: string, 
    limit: number = 20, 
    offset: number = 0
  ): Promise<{
    consultations: Consultation[];
    total: number;
  }> {
    const countQuery = `
      SELECT COUNT(*) as total
      FROM consultations
      WHERE patient_id = $1
    `;

    const dataQuery = `
      SELECT id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
      FROM consultations
      WHERE patient_id = $1
      ORDER BY scheduled_at DESC
      LIMIT $2 OFFSET $3
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, [patientId]),
      this.db.query(dataQuery, [patientId, limit, offset])
    ]);

    return {
      consultations: dataResult.rows.map((row: any) => this.mapRowToConsultation(row)),
      total: parseInt(countResult.rows[0].total)
    };
  }

  async findByDoctor(
    doctorId: string, 
    limit: number = 20, 
    offset: number = 0
  ): Promise<{
    consultations: Consultation[];
    total: number;
  }> {
    const countQuery = `
      SELECT COUNT(*) as total
      FROM consultations
      WHERE doctor_id = $1
    `;

    const dataQuery = `
      SELECT id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
      FROM consultations
      WHERE doctor_id = $1
      ORDER BY scheduled_at DESC
      LIMIT $2 OFFSET $3
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, [doctorId]),
      this.db.query(dataQuery, [doctorId, limit, offset])
    ]);

    return {
      consultations: dataResult.rows.map((row: any) => this.mapRowToConsultation(row)),
      total: parseInt(countResult.rows[0].total)
    };
  }

  async findByStatus(
    status: Consultation['status'],
    limit: number = 20,
    offset: number = 0
  ): Promise<{
    consultations: Consultation[];
    total: number;
  }> {
    const countQuery = `
      SELECT COUNT(*) as total
      FROM consultations
      WHERE status = $1
    `;

    const dataQuery = `
      SELECT id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
      FROM consultations
      WHERE status = $1
      ORDER BY scheduled_at DESC
      LIMIT $2 OFFSET $3
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, [status]),
      this.db.query(dataQuery, [status, limit, offset])
    ]);

    return {
      consultations: dataResult.rows.map((row: any) => this.mapRowToConsultation(row)),
      total: parseInt(countResult.rows[0].total)
    };
  }

  async updateStatus(
    id: string, 
    status: Consultation['status'], 
    completedAt?: Date
  ): Promise<Consultation | null> {
    const query = `
      UPDATE consultations
      SET status = $1, completed_at = $2
      WHERE id = $3
      RETURNING id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
    `;

    const values = [status, completedAt || null, id];
    const result = await this.db.query(query, values);
    
    return result.rows.length > 0 ? this.mapRowToConsultation(result.rows[0]) : null;
  }

  async cancel(request: CancelBookingRequest): Promise<Consultation | null> {
    const query = `
      UPDATE consultations
      SET status = 'CANCELLED', notes = COALESCE(notes || ' | ', '') || 'Cancelled by: ' || $2 || '. Reason: ' || COALESCE($3, 'No reason provided')
      WHERE id = $1 AND status IN ('SCHEDULED', 'IN_PROGRESS')
      RETURNING id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
    `;

    const values = [request.consultationId, request.cancelledBy, request.reason];
    const result = await this.db.query(query, values);
    
    return result.rows.length > 0 ? this.mapRowToConsultation(result.rows[0]) : null;
  }

  async findUpcoming(
    doctorId?: string, 
    patientId?: string, 
    hoursAhead: number = 24
  ): Promise<Consultation[]> {
    let whereConditions = ['status = $1', 'scheduled_at > NOW()', 'scheduled_at <= NOW() + INTERVAL \'1 hour\' * $2'];
    let values: any[] = ['SCHEDULED', hoursAhead];
    let paramIndex = 3;

    if (doctorId) {
      whereConditions.push(`doctor_id = $${paramIndex}`);
      values.push(doctorId);
      paramIndex++;
    }

    if (patientId) {
      whereConditions.push(`patient_id = $${paramIndex}`);
      values.push(patientId);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');

    const query = `
      SELECT id, patient_id, doctor_id, slot_id, status, scheduled_at, completed_at, notes, created_at
      FROM consultations
      WHERE ${whereClause}
      ORDER BY scheduled_at ASC
    `;

    const result = await this.db.query(query, values);
    return result.rows.map((row: any) => this.mapRowToConsultation(row));
  }

  async deleteById(id: string): Promise<boolean> {
    const query = 'DELETE FROM consultations WHERE id = $1';
    const result = await this.db.query(query, [id]);
    return result.rowCount > 0;
  }

  private mapRowToConsultation(row: any): Consultation {
    return {
      id: row.id,
      patientId: row.patient_id,
      doctorId: row.doctor_id,
      slotId: row.slot_id,
      status: row.status,
      scheduledAt: new Date(row.scheduled_at),
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
      notes: row.notes,
      createdAt: new Date(row.created_at)
    };
  }
}