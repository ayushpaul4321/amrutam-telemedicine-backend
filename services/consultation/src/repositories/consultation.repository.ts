import { DatabaseConnection } from '@amrutam/utils';
import { Consultation, PaginatedResponse } from '@amrutam/types';
import { 
  CreateConsultationRequest, 
  UpdateConsultationRequest,
  ConsultationQueryRequest,
  ConsultationNotFoundError,
  EncryptedPHI
} from '../types';
import { PHIEncryptionService } from '../services/phi-encryption.service';
import { v4 as uuidv4 } from 'uuid';

export class ConsultationRepository {
  constructor(
    private db: DatabaseConnection,
    private phiEncryption: PHIEncryptionService
  ) {}

  /**
   * Create a new consultation record
   */
  async create(request: CreateConsultationRequest): Promise<Consultation> {
    const client = await this.db.getClient();
    
    try {
      const consultationId = uuidv4();
      
      // Encrypt notes if provided
      let notesEncrypted: EncryptedPHI | null = null;
      if (request.notes) {
        notesEncrypted = this.phiEncryption.encrypt(request.notes);
      }

      const query = `
        INSERT INTO consultations (
          id, patient_id, doctor_id, slot_id, status, 
          scheduled_at, notes_encrypted, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
        RETURNING id, patient_id, doctor_id, slot_id, status, 
                  scheduled_at, completed_at, created_at
      `;

      const values = [
        consultationId,
        request.patientId,
        request.doctorId,
        request.slotId,
        'SCHEDULED',
        request.scheduledAt,
        notesEncrypted ? JSON.stringify(notesEncrypted) : null
      ];

      const result = await client.query(query, values);
      const row = result.rows[0];

      // Create audit event
      await this.createConsultationEvent(
        client,
        consultationId,
        'CONSULTATION_CREATED',
        request.patientId,
        null,
        {
          patientId: request.patientId,
          doctorId: request.doctorId,
          slotId: request.slotId,
          scheduledAt: request.scheduledAt
        },
        {
          sessionId: request.sessionId,
          ipAddress: request.ipAddress,
          userAgent: request.userAgent
        }
      );

      return {
        id: row.id,
        patientId: row.patient_id,
        doctorId: row.doctor_id,
        slotId: row.slot_id,
        status: row.status,
        scheduledAt: row.scheduled_at,
        completedAt: row.completed_at,
        notes: request.notes, // Return original notes (not encrypted)
        createdAt: row.created_at
      };
    } finally {
      client.release();
    }
  }

  /**
   * Find consultation by ID
   */
  async findById(id: string): Promise<Consultation | null> {
    const client = await this.db.getClient();
    
    try {
      const query = `
        SELECT id, patient_id, doctor_id, slot_id, status, 
               scheduled_at, completed_at, notes_encrypted, created_at
        FROM consultations 
        WHERE id = $1
      `;

      const result = await client.query(query, [id]);
      
      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      
      // Decrypt notes if present
      let notes: string | undefined;
      if (row.notes_encrypted) {
        try {
          const encryptedNotes = JSON.parse(row.notes_encrypted) as EncryptedPHI;
          notes = this.phiEncryption.decrypt(encryptedNotes);
        } catch (error) {
          console.error('Failed to decrypt consultation notes:', error);
          notes = undefined;
        }
      }

      return {
        id: row.id,
        patientId: row.patient_id,
        doctorId: row.doctor_id,
        slotId: row.slot_id,
        status: row.status,
        scheduledAt: row.scheduled_at,
        completedAt: row.completed_at,
        notes,
        createdAt: row.created_at
      };
    } finally {
      client.release();
    }
  }

  /**
   * Update consultation
   */
  async update(id: string, request: UpdateConsultationRequest, actorId: string): Promise<Consultation> {
    const client = await this.db.getClient();
    
    try {
      await client.query('BEGIN');

      // Get current consultation for audit trail
      const currentConsultation = await this.findById(id);
      if (!currentConsultation) {
        throw new ConsultationNotFoundError(id);
      }

      // Build update query dynamically
      const updateFields: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (request.status !== undefined) {
        updateFields.push(`status = $${paramIndex++}`);
        values.push(request.status);
      }

      if (request.completedAt !== undefined) {
        updateFields.push(`completed_at = $${paramIndex++}`);
        values.push(request.completedAt);
      }

      if (request.notes !== undefined) {
        const notesEncrypted = this.phiEncryption.encrypt(request.notes);
        updateFields.push(`notes_encrypted = $${paramIndex++}`);
        values.push(JSON.stringify(notesEncrypted));
      }

      if (updateFields.length === 0) {
        return currentConsultation;
      }

      updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(id);

      const query = `
        UPDATE consultations 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING id, patient_id, doctor_id, slot_id, status, 
                  scheduled_at, completed_at, notes_encrypted, created_at
      `;

      const result = await client.query(query, values);
      const row = result.rows[0];

      // Decrypt notes if present
      let notes: string | undefined;
      if (row.notes_encrypted) {
        try {
          const encryptedNotes = JSON.parse(row.notes_encrypted) as EncryptedPHI;
          notes = this.phiEncryption.decrypt(encryptedNotes);
        } catch (error) {
          console.error('Failed to decrypt consultation notes:', error);
          notes = undefined;
        }
      }

      const updatedConsultation: Consultation = {
        id: row.id,
        patientId: row.patient_id,
        doctorId: row.doctor_id,
        slotId: row.slot_id,
        status: row.status,
        scheduledAt: row.scheduled_at,
        completedAt: row.completed_at,
        notes,
        createdAt: row.created_at
      };

      // Create audit event
      await this.createConsultationEvent(
        client,
        id,
        'CONSULTATION_UPDATED',
        actorId,
        currentConsultation,
        updatedConsultation,
        {
          sessionId: request.sessionId,
          ipAddress: request.ipAddress,
          userAgent: request.userAgent
        }
      );

      await client.query('COMMIT');
      return updatedConsultation;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Find consultations with query parameters
   */
  async findMany(query: ConsultationQueryRequest): Promise<PaginatedResponse<Consultation>> {
    const client = await this.db.getClient();
    
    try {
      // Build WHERE clause dynamically
      const whereConditions: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (query.patientId) {
        whereConditions.push(`patient_id = $${paramIndex++}`);
        values.push(query.patientId);
      }

      if (query.doctorId) {
        whereConditions.push(`doctor_id = $${paramIndex++}`);
        values.push(query.doctorId);
      }

      if (query.status) {
        whereConditions.push(`status = $${paramIndex++}`);
        values.push(query.status);
      }

      if (query.startDate) {
        whereConditions.push(`scheduled_at >= $${paramIndex++}`);
        values.push(query.startDate);
      }

      if (query.endDate) {
        whereConditions.push(`scheduled_at <= $${paramIndex++}`);
        values.push(query.endDate);
      }

      const whereClause = whereConditions.length > 0 
        ? `WHERE ${whereConditions.join(' AND ')}`
        : '';

      // Count total records
      const countQuery = `
        SELECT COUNT(*) as total
        FROM consultations 
        ${whereClause}
      `;

      const countResult = await client.query(countQuery, values);
      const total = parseInt(countResult.rows[0].total);

      // Calculate pagination
      const page = query.page || 1;
      const limit = query.limit || 20;
      const offset = (page - 1) * limit;
      const totalPages = Math.ceil(total / limit);

      // Get paginated results
      const dataQuery = `
        SELECT id, patient_id, doctor_id, slot_id, status, 
               scheduled_at, completed_at, notes_encrypted, created_at
        FROM consultations 
        ${whereClause}
        ORDER BY scheduled_at DESC, created_at DESC
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;

      values.push(limit, offset);
      const dataResult = await client.query(dataQuery, values);

      // Decrypt notes for each consultation
      const consultations: Consultation[] = dataResult.rows.map(row => {
        let notes: string | undefined;
        if (row.notes_encrypted) {
          try {
            const encryptedNotes = JSON.parse(row.notes_encrypted) as EncryptedPHI;
            notes = this.phiEncryption.decrypt(encryptedNotes);
          } catch (error) {
            console.error('Failed to decrypt consultation notes:', error);
            notes = undefined;
          }
        }

        return {
          id: row.id,
          patientId: row.patient_id,
          doctorId: row.doctor_id,
          slotId: row.slot_id,
          status: row.status,
          scheduledAt: row.scheduled_at,
          completedAt: row.completed_at,
          notes,
          createdAt: row.created_at
        };
      });

      return {
        success: true,
        data: consultations,
        pagination: {
          page,
          limit,
          total,
          totalPages
        }
      };
    } finally {
      client.release();
    }
  }

  /**
   * Mark billing event as sent
   */
  async markBillingEventSent(consultationId: string): Promise<void> {
    const client = await this.db.getClient();
    
    try {
      const query = `
        UPDATE consultations 
        SET billing_event_sent = TRUE, billing_event_sent_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `;

      await client.query(query, [consultationId]);
    } finally {
      client.release();
    }
  }

  /**
   * Get consultations that need billing events sent
   */
  async findConsultationsNeedingBillingEvents(): Promise<Consultation[]> {
    const client = await this.db.getClient();
    
    try {
      const query = `
        SELECT id, patient_id, doctor_id, slot_id, status, 
               scheduled_at, completed_at, notes_encrypted, created_at
        FROM consultations 
        WHERE status = 'COMPLETED' 
          AND billing_event_sent = FALSE
        ORDER BY completed_at ASC
        LIMIT 100
      `;

      const result = await client.query(query);

      return result.rows.map(row => {
        let notes: string | undefined;
        if (row.notes_encrypted) {
          try {
            const encryptedNotes = JSON.parse(row.notes_encrypted) as EncryptedPHI;
            notes = this.phiEncryption.decrypt(encryptedNotes);
          } catch (error) {
            console.error('Failed to decrypt consultation notes:', error);
            notes = undefined;
          }
        }

        return {
          id: row.id,
          patientId: row.patient_id,
          doctorId: row.doctor_id,
          slotId: row.slot_id,
          status: row.status,
          scheduledAt: row.scheduled_at,
          completedAt: row.completed_at,
          notes,
          createdAt: row.created_at
        };
      });
    } finally {
      client.release();
    }
  }

  /**
   * Create consultation event for audit trail
   */
  private async createConsultationEvent(
    client: any,
    consultationId: string,
    eventType: string,
    actorId: string,
    oldValues: any,
    newValues: any,
    metadata: any
  ): Promise<void> {
    const query = `
      INSERT INTO consultation_events (
        consultation_id, event_type, actor_id, old_values, new_values, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6)
    `;

    const values = [
      consultationId,
      eventType,
      actorId,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      metadata ? JSON.stringify(metadata) : null
    ];

    await client.query(query, values);
  }
}