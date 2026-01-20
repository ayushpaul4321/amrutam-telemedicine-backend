import { PoolClient } from 'pg';
import { DatabaseConnection } from '@amrutam/utils';
import { AuditLog, AuditLogCreate, AuditQuery, AuditStats } from '../types';
import { EncryptionService } from '../services/encryption.service';
import { v4 as uuidv4 } from 'uuid';

export class AuditRepository {
  private db: DatabaseConnection;
  private encryptionService: EncryptionService;

  constructor(db: DatabaseConnection, encryptionService: EncryptionService) {
    this.db = db;
    this.encryptionService = encryptionService;
  }

  async create(auditLog: AuditLogCreate, client?: PoolClient): Promise<AuditLog> {
    const executor = client || this.db;
    const id = uuidv4();

    // Encrypt sensitive data
    const encryptedOldValues = auditLog.oldValues 
      ? this.encryptionService.encryptObject(auditLog.oldValues)
      : null;
    
    const encryptedNewValues = auditLog.newValues 
      ? this.encryptionService.encryptObject(auditLog.newValues)
      : null;

    const query = `
      INSERT INTO audit_logs (
        id, actor_id, action, resource, resource_id, 
        old_values_encrypted, old_values_iv, old_values_tag,
        new_values_encrypted, new_values_iv, new_values_tag,
        ip_address, user_agent, session_id, correlation_id, event_id, encrypted
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING id, actor_id, action, resource, resource_id, 
                old_values_encrypted, old_values_iv, old_values_tag,
                new_values_encrypted, new_values_iv, new_values_tag,
                ip_address, user_agent, session_id, correlation_id, event_id, encrypted, created_at
    `;

    const values = [
      id,
      auditLog.actorId,
      auditLog.action,
      auditLog.resource,
      auditLog.resourceId,
      encryptedOldValues?.encrypted || null,
      encryptedOldValues?.iv || null,
      encryptedOldValues?.tag || null,
      encryptedNewValues?.encrypted || null,
      encryptedNewValues?.iv || null,
      encryptedNewValues?.tag || null,
      auditLog.ipAddress || null,
      auditLog.userAgent || null,
      auditLog.sessionId || null,
      auditLog.correlationId,
      auditLog.eventId || null,
      true // encrypted flag
    ];

    const result = await executor.query(query, values);
    return this.mapRowToAuditLog(result.rows[0]);
  }

  async findById(id: string): Promise<AuditLog | null> {
    const query = `
      SELECT id, actor_id, action, resource, resource_id, 
             old_values_encrypted, old_values_iv, old_values_tag,
             new_values_encrypted, new_values_iv, new_values_tag,
             ip_address, user_agent, session_id, correlation_id, event_id, encrypted, created_at
      FROM audit_logs
      WHERE id = $1
    `;

    const result = await this.db.query(query, [id]);
    return result.rows.length > 0 ? this.mapRowToAuditLog(result.rows[0]) : null;
  }

  async findByQuery(query: AuditQuery): Promise<{ logs: AuditLog[]; total: number }> {
    const conditions: string[] = [];
    const values: any[] = [];
    let paramCount = 0;

    if (query.actorId) {
      conditions.push(`actor_id = $${++paramCount}`);
      values.push(query.actorId);
    }

    if (query.action) {
      conditions.push(`action = $${++paramCount}`);
      values.push(query.action);
    }

    if (query.resource) {
      conditions.push(`resource = $${++paramCount}`);
      values.push(query.resource);
    }

    if (query.resourceId) {
      conditions.push(`resource_id = $${++paramCount}`);
      values.push(query.resourceId);
    }

    if (query.correlationId) {
      conditions.push(`correlation_id = $${++paramCount}`);
      values.push(query.correlationId);
    }

    if (query.startDate) {
      conditions.push(`created_at >= $${++paramCount}`);
      values.push(query.startDate);
    }

    if (query.endDate) {
      conditions.push(`created_at <= $${++paramCount}`);
      values.push(query.endDate);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM audit_logs ${whereClause}`;
    const countResult = await this.db.query(countQuery, values);
    const total = parseInt(countResult.rows[0].total);

    // Get paginated results
    const limit = query.limit || 50;
    const offset = query.offset || 0;

    const selectQuery = `
      SELECT id, actor_id, action, resource, resource_id, 
             old_values_encrypted, old_values_iv, old_values_tag,
             new_values_encrypted, new_values_iv, new_values_tag,
             ip_address, user_agent, session_id, correlation_id, event_id, encrypted, created_at
      FROM audit_logs
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${++paramCount} OFFSET $${++paramCount}
    `;

    values.push(limit, offset);

    const result = await this.db.query(selectQuery, values);
    const logs = result.rows.map((row: any) => this.mapRowToAuditLog(row));

    return { logs, total };
  }

  async findByCorrelationId(correlationId: string): Promise<AuditLog[]> {
    const query = `
      SELECT id, actor_id, action, resource, resource_id, 
             old_values_encrypted, old_values_iv, old_values_tag,
             new_values_encrypted, new_values_iv, new_values_tag,
             ip_address, user_agent, session_id, correlation_id, event_id, encrypted, created_at
      FROM audit_logs
      WHERE correlation_id = $1
      ORDER BY created_at ASC
    `;

    const result = await this.db.query(query, [correlationId]);
    return result.rows.map((row: any) => this.mapRowToAuditLog(row));
  }

  async getStats(startDate?: Date, endDate?: Date): Promise<AuditStats> {
    const conditions: string[] = [];
    const values: any[] = [];
    let paramCount = 0;

    if (startDate) {
      conditions.push(`created_at >= $${++paramCount}`);
      values.push(startDate);
    }

    if (endDate) {
      conditions.push(`created_at <= $${++paramCount}`);
      values.push(endDate);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        COUNT(*) as total_logs,
        MIN(created_at) as earliest,
        MAX(created_at) as latest,
        json_object_agg(action, action_count) as logs_by_action,
        json_object_agg(resource, resource_count) as logs_by_resource,
        json_object_agg(actor_id, actor_count) as logs_by_actor
      FROM (
        SELECT 
          action,
          resource,
          actor_id,
          COUNT(*) OVER () as total_logs,
          MIN(created_at) OVER () as earliest,
          MAX(created_at) OVER () as latest,
          COUNT(*) OVER (PARTITION BY action) as action_count,
          COUNT(*) OVER (PARTITION BY resource) as resource_count,
          COUNT(*) OVER (PARTITION BY actor_id) as actor_count,
          ROW_NUMBER() OVER (PARTITION BY action ORDER BY created_at) as action_rn,
          ROW_NUMBER() OVER (PARTITION BY resource ORDER BY created_at) as resource_rn,
          ROW_NUMBER() OVER (PARTITION BY actor_id ORDER BY created_at) as actor_rn
        FROM audit_logs
        ${whereClause}
      ) stats
      WHERE action_rn = 1 OR resource_rn = 1 OR actor_rn = 1
      GROUP BY total_logs, earliest, latest
    `;

    const result = await this.db.query(query, values);
    
    if (result.rows.length === 0) {
      return {
        totalLogs: 0,
        logsByAction: {},
        logsByResource: {},
        logsByActor: {},
        dateRange: {
          earliest: new Date(),
          latest: new Date()
        }
      };
    }

    const row = result.rows[0];
    
    return {
      totalLogs: parseInt(row.total_logs),
      logsByAction: row.logs_by_action || {},
      logsByResource: row.logs_by_resource || {},
      logsByActor: row.logs_by_actor || {},
      dateRange: {
        earliest: new Date(row.earliest),
        latest: new Date(row.latest)
      }
    };
  }

  async deleteOldLogs(olderThanDays: number): Promise<number> {
    const query = `
      DELETE FROM audit_logs
      WHERE created_at < NOW() - INTERVAL '1 day' * $1
    `;

    const result = await this.db.query(query, [olderThanDays]);
    return result.rowCount;
  }

  private mapRowToAuditLog(row: any): AuditLog {
    let oldValues = null;
    let newValues = null;

    // Decrypt values if they exist
    if (row.old_values_encrypted && row.old_values_iv && row.old_values_tag) {
      try {
        oldValues = this.encryptionService.decryptObject({
          encrypted: row.old_values_encrypted,
          iv: row.old_values_iv,
          tag: row.old_values_tag
        });
      } catch (error) {
        // Log decryption error but don't fail the entire operation
        console.error('Failed to decrypt old values for audit log:', row.id, error);
      }
    }

    if (row.new_values_encrypted && row.new_values_iv && row.new_values_tag) {
      try {
        newValues = this.encryptionService.decryptObject({
          encrypted: row.new_values_encrypted,
          iv: row.new_values_iv,
          tag: row.new_values_tag
        });
      } catch (error) {
        // Log decryption error but don't fail the entire operation
        console.error('Failed to decrypt new values for audit log:', row.id, error);
      }
    }

    return {
      id: row.id,
      actorId: row.actor_id,
      action: row.action,
      resource: row.resource,
      resourceId: row.resource_id,
      oldValues,
      newValues,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      sessionId: row.session_id,
      correlationId: row.correlation_id,
      eventId: row.event_id,
      encrypted: row.encrypted,
      createdAt: new Date(row.created_at)
    };
  }
}