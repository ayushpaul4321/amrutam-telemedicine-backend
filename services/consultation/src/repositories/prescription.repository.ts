import { DatabaseConnection } from '@amrutam/utils';
import { Prescription, PaginatedResponse } from '@amrutam/types';
import { 
  CreatePrescriptionRequest, 
  UpdatePrescriptionRequest,
  PrescriptionQueryRequest,
  PrescriptionNotFoundError,
  EncryptedPHI
} from '../types';
import { PHIEncryptionService } from '../services/phi-encryption.service';
import { v4 as uuidv4 } from 'uuid';

export class PrescriptionRepository {
  constructor(
    private db: DatabaseConnection,
    private phiEncryption: PHIEncryptionService
  ) {}

  /**
   * Create a new prescription record
   */
  async create(request: CreatePrescriptionRequest): Promise<Prescription> {
    const client = await this.db.getClient();
    
    try {
      const prescriptionId = uuidv4();
      
      // Encrypt all PHI fields
      const medicationEncrypted = this.phiEncryption.encrypt(request.medication);
      const dosageEncrypted = this.phiEncryption.encrypt(request.dosage);
      const durationEncrypted = this.phiEncryption.encrypt(request.duration);
      const instructionsEncrypted = this.phiEncryption.encrypt(request.instructions);

      const query = `
        INSERT INTO prescriptions (
          id, consultation_id, medication_encrypted, dosage_encrypted, 
          duration_encrypted, instructions_encrypted, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
        RETURNING id, consultation_id, created_at
      `;

      const values = [
        prescriptionId,
        request.consultationId,
        JSON.stringify(medicationEncrypted),
        JSON.stringify(dosageEncrypted),
        JSON.stringify(durationEncrypted),
        JSON.stringify(instructionsEncrypted)
      ];

      const result = await client.query(query, values);
      const row = result.rows[0];

      return {
        id: row.id,
        consultationId: row.consultation_id,
        medication: request.medication,
        dosage: request.dosage,
        duration: request.duration,
        instructions: request.instructions,
        createdAt: row.created_at
      };
    } finally {
      client.release();
    }
  }

  /**
   * Create multiple prescriptions in a transaction
   */
  async createMany(requests: CreatePrescriptionRequest[]): Promise<Prescription[]> {
    const client = await this.db.getClient();
    
    try {
      await client.query('BEGIN');
      
      const prescriptions: Prescription[] = [];
      
      for (const request of requests) {
        const prescriptionId = uuidv4();
        
        // Encrypt all PHI fields
        const medicationEncrypted = this.phiEncryption.encrypt(request.medication);
        const dosageEncrypted = this.phiEncryption.encrypt(request.dosage);
        const durationEncrypted = this.phiEncryption.encrypt(request.duration);
        const instructionsEncrypted = this.phiEncryption.encrypt(request.instructions);

        const query = `
          INSERT INTO prescriptions (
            id, consultation_id, medication_encrypted, dosage_encrypted, 
            duration_encrypted, instructions_encrypted, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
          RETURNING id, consultation_id, created_at
        `;

        const values = [
          prescriptionId,
          request.consultationId,
          JSON.stringify(medicationEncrypted),
          JSON.stringify(dosageEncrypted),
          JSON.stringify(durationEncrypted),
          JSON.stringify(instructionsEncrypted)
        ];

        const result = await client.query(query, values);
        const row = result.rows[0];

        prescriptions.push({
          id: row.id,
          consultationId: row.consultation_id,
          medication: request.medication,
          dosage: request.dosage,
          duration: request.duration,
          instructions: request.instructions,
          createdAt: row.created_at
        });
      }

      await client.query('COMMIT');
      return prescriptions;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Find prescription by ID
   */
  async findById(id: string): Promise<Prescription | null> {
    const client = await this.db.getClient();
    
    try {
      const query = `
        SELECT id, consultation_id, medication_encrypted, dosage_encrypted, 
               duration_encrypted, instructions_encrypted, created_at
        FROM prescriptions 
        WHERE id = $1
      `;

      const result = await client.query(query, [id]);
      
      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      
      // Decrypt all PHI fields
      try {
        const medicationEncrypted = JSON.parse(row.medication_encrypted) as EncryptedPHI;
        const dosageEncrypted = JSON.parse(row.dosage_encrypted) as EncryptedPHI;
        const durationEncrypted = JSON.parse(row.duration_encrypted) as EncryptedPHI;
        const instructionsEncrypted = JSON.parse(row.instructions_encrypted) as EncryptedPHI;

        return {
          id: row.id,
          consultationId: row.consultation_id,
          medication: this.phiEncryption.decrypt(medicationEncrypted),
          dosage: this.phiEncryption.decrypt(dosageEncrypted),
          duration: this.phiEncryption.decrypt(durationEncrypted),
          instructions: this.phiEncryption.decrypt(instructionsEncrypted),
          createdAt: row.created_at
        };
      } catch (error) {
        console.error('Failed to decrypt prescription data:', error);
        throw new Error('Failed to decrypt prescription data');
      }
    } finally {
      client.release();
    }
  }

  /**
   * Find prescriptions by consultation ID
   */
  async findByConsultationId(consultationId: string): Promise<Prescription[]> {
    const client = await this.db.getClient();
    
    try {
      const query = `
        SELECT id, consultation_id, medication_encrypted, dosage_encrypted, 
               duration_encrypted, instructions_encrypted, created_at
        FROM prescriptions 
        WHERE consultation_id = $1
        ORDER BY created_at ASC
      `;

      const result = await client.query(query, [consultationId]);
      
      return result.rows.map(row => {
        try {
          const medicationEncrypted = JSON.parse(row.medication_encrypted) as EncryptedPHI;
          const dosageEncrypted = JSON.parse(row.dosage_encrypted) as EncryptedPHI;
          const durationEncrypted = JSON.parse(row.duration_encrypted) as EncryptedPHI;
          const instructionsEncrypted = JSON.parse(row.instructions_encrypted) as EncryptedPHI;

          return {
            id: row.id,
            consultationId: row.consultation_id,
            medication: this.phiEncryption.decrypt(medicationEncrypted),
            dosage: this.phiEncryption.decrypt(dosageEncrypted),
            duration: this.phiEncryption.decrypt(durationEncrypted),
            instructions: this.phiEncryption.decrypt(instructionsEncrypted),
            createdAt: row.created_at
          };
        } catch (error) {
          console.error('Failed to decrypt prescription data:', error);
          throw new Error('Failed to decrypt prescription data');
        }
      });
    } finally {
      client.release();
    }
  }

  /**
   * Update prescription
   */
  async update(id: string, request: UpdatePrescriptionRequest): Promise<Prescription> {
    const client = await this.db.getClient();
    
    try {
      // Get current prescription
      const currentPrescription = await this.findById(id);
      if (!currentPrescription) {
        throw new PrescriptionNotFoundError(id);
      }

      // Build update query dynamically
      const updateFields: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (request.medication !== undefined) {
        const medicationEncrypted = this.phiEncryption.encrypt(request.medication);
        updateFields.push(`medication_encrypted = $${paramIndex++}`);
        values.push(JSON.stringify(medicationEncrypted));
      }

      if (request.dosage !== undefined) {
        const dosageEncrypted = this.phiEncryption.encrypt(request.dosage);
        updateFields.push(`dosage_encrypted = $${paramIndex++}`);
        values.push(JSON.stringify(dosageEncrypted));
      }

      if (request.duration !== undefined) {
        const durationEncrypted = this.phiEncryption.encrypt(request.duration);
        updateFields.push(`duration_encrypted = $${paramIndex++}`);
        values.push(JSON.stringify(durationEncrypted));
      }

      if (request.instructions !== undefined) {
        const instructionsEncrypted = this.phiEncryption.encrypt(request.instructions);
        updateFields.push(`instructions_encrypted = $${paramIndex++}`);
        values.push(JSON.stringify(instructionsEncrypted));
      }

      if (updateFields.length === 0) {
        return currentPrescription;
      }

      updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(id);

      const query = `
        UPDATE prescriptions 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING id, consultation_id, medication_encrypted, dosage_encrypted, 
                  duration_encrypted, instructions_encrypted, created_at
      `;

      const result = await client.query(query, values);
      const row = result.rows[0];

      // Decrypt all PHI fields
      try {
        const medicationEncrypted = JSON.parse(row.medication_encrypted) as EncryptedPHI;
        const dosageEncrypted = JSON.parse(row.dosage_encrypted) as EncryptedPHI;
        const durationEncrypted = JSON.parse(row.duration_encrypted) as EncryptedPHI;
        const instructionsEncrypted = JSON.parse(row.instructions_encrypted) as EncryptedPHI;

        return {
          id: row.id,
          consultationId: row.consultation_id,
          medication: this.phiEncryption.decrypt(medicationEncrypted),
          dosage: this.phiEncryption.decrypt(dosageEncrypted),
          duration: this.phiEncryption.decrypt(durationEncrypted),
          instructions: this.phiEncryption.decrypt(instructionsEncrypted),
          createdAt: row.created_at
        };
      } catch (error) {
        console.error('Failed to decrypt prescription data:', error);
        throw new Error('Failed to decrypt prescription data');
      }
    } finally {
      client.release();
    }
  }

  /**
   * Find prescriptions with query parameters
   */
  async findMany(query: PrescriptionQueryRequest): Promise<PaginatedResponse<Prescription>> {
    const client = await this.db.getClient();
    
    try {
      // Build WHERE clause dynamically
      const whereConditions: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (query.consultationId) {
        whereConditions.push(`consultation_id = $${paramIndex++}`);
        values.push(query.consultationId);
      }

      if (query.startDate) {
        whereConditions.push(`created_at >= $${paramIndex++}`);
        values.push(query.startDate);
      }

      if (query.endDate) {
        whereConditions.push(`created_at <= $${paramIndex++}`);
        values.push(query.endDate);
      }

      // For patient/doctor queries, we need to join with consultations
      let joinClause = '';
      if (query.patientId || query.doctorId) {
        joinClause = 'JOIN consultations c ON p.consultation_id = c.id';
        
        if (query.patientId) {
          whereConditions.push(`c.patient_id = $${paramIndex++}`);
          values.push(query.patientId);
        }

        if (query.doctorId) {
          whereConditions.push(`c.doctor_id = $${paramIndex++}`);
          values.push(query.doctorId);
        }
      }

      const whereClause = whereConditions.length > 0 
        ? `WHERE ${whereConditions.join(' AND ')}`
        : '';

      // Count total records
      const countQuery = `
        SELECT COUNT(*) as total
        FROM prescriptions p
        ${joinClause}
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
        SELECT p.id, p.consultation_id, p.medication_encrypted, p.dosage_encrypted, 
               p.duration_encrypted, p.instructions_encrypted, p.created_at
        FROM prescriptions p
        ${joinClause}
        ${whereClause}
        ORDER BY p.created_at DESC
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;

      values.push(limit, offset);
      const dataResult = await client.query(dataQuery, values);

      // Decrypt PHI fields for each prescription
      const prescriptions: Prescription[] = dataResult.rows.map(row => {
        try {
          const medicationEncrypted = JSON.parse(row.medication_encrypted) as EncryptedPHI;
          const dosageEncrypted = JSON.parse(row.dosage_encrypted) as EncryptedPHI;
          const durationEncrypted = JSON.parse(row.duration_encrypted) as EncryptedPHI;
          const instructionsEncrypted = JSON.parse(row.instructions_encrypted) as EncryptedPHI;

          return {
            id: row.id,
            consultationId: row.consultation_id,
            medication: this.phiEncryption.decrypt(medicationEncrypted),
            dosage: this.phiEncryption.decrypt(dosageEncrypted),
            duration: this.phiEncryption.decrypt(durationEncrypted),
            instructions: this.phiEncryption.decrypt(instructionsEncrypted),
            createdAt: row.created_at
          };
        } catch (error) {
          console.error('Failed to decrypt prescription data:', error);
          throw new Error('Failed to decrypt prescription data');
        }
      });

      return {
        success: true,
        data: prescriptions,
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
   * Delete prescription
   */
  async delete(id: string): Promise<void> {
    const client = await this.db.getClient();
    
    try {
      const query = `DELETE FROM prescriptions WHERE id = $1`;
      const result = await client.query(query, [id]);
      
      if (result.rowCount === 0) {
        throw new PrescriptionNotFoundError(id);
      }
    } finally {
      client.release();
    }
  }
}