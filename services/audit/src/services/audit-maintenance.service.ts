import winston from 'winston';
import { DatabaseConnection } from '@amrutam/utils';
import { AuditRepository } from '../repositories/audit.repository';

export class AuditMaintenanceService {
  private db: DatabaseConnection;
  private auditRepository: AuditRepository;
  private logger: winston.Logger;

  constructor(db: DatabaseConnection, auditRepository: AuditRepository, logger: winston.Logger) {
    this.db = db;
    this.auditRepository = auditRepository;
    this.logger = logger;
  }

  /**
   * Create new monthly partition for audit logs
   */
  async createMonthlyPartition(year: number, month: number): Promise<void> {
    const partitionName = `audit_logs_y${year}m${month.toString().padStart(2, '0')}`;
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 1);

    const query = `
      CREATE TABLE IF NOT EXISTS ${partitionName} PARTITION OF audit_logs
      FOR VALUES FROM ('${startDate.toISOString().split('T')[0]}') TO ('${endDate.toISOString().split('T')[0]}')
    `;

    try {
      await this.db.query(query);
      this.logger.info('Created monthly partition', {
        partitionName,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString()
      });
    } catch (error) {
      this.logger.error('Failed to create monthly partition', {
        error: error instanceof Error ? error.message : error,
        partitionName,
        year,
        month
      });
      throw error;
    }
  }

  /**
   * Create partitions for the next N months
   */
  async createFuturePartitions(monthsAhead: number = 6): Promise<void> {
    const now = new Date();
    const promises: Promise<void>[] = [];

    for (let i = 0; i < monthsAhead; i++) {
      const futureDate = new Date(now.getFullYear(), now.getMonth() + i + 1, 1);
      promises.push(this.createMonthlyPartition(futureDate.getFullYear(), futureDate.getMonth() + 1));
    }

    await Promise.all(promises);
    this.logger.info('Created future partitions', { monthsAhead });
  }

  /**
   * Delete old audit logs based on retention policy
   */
  async cleanupOldLogs(retentionDays: number = 2555): Promise<number> { // ~7 years default
    try {
      const deletedCount = await this.auditRepository.deleteOldLogs(retentionDays);
      
      this.logger.info('Cleaned up old audit logs', {
        deletedCount,
        retentionDays
      });

      return deletedCount;
    } catch (error) {
      this.logger.error('Failed to cleanup old audit logs', {
        error: error instanceof Error ? error.message : error,
        retentionDays
      });
      throw error;
    }
  }

  /**
   * Drop old partitions that are beyond retention period
   */
  async dropOldPartitions(retentionMonths: number = 84): Promise<void> { // 7 years default
    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - retentionMonths);

    const query = `
      SELECT schemaname, tablename 
      FROM pg_tables 
      WHERE tablename LIKE 'audit_logs_y%' 
      AND schemaname = 'public'
    `;

    try {
      const result = await this.db.query(query);
      const partitionsToDrop: string[] = [];

      for (const row of result.rows) {
        const tableName = row.tablename;
        const match = tableName.match(/audit_logs_y(\d{4})m(\d{2})/);
        
        if (match) {
          const year = parseInt(match[1]);
          const month = parseInt(match[2]);
          const partitionDate = new Date(year, month - 1, 1);

          if (partitionDate < cutoffDate) {
            partitionsToDrop.push(tableName);
          }
        }
      }

      for (const partitionName of partitionsToDrop) {
        await this.db.query(`DROP TABLE IF EXISTS ${partitionName}`);
        this.logger.info('Dropped old partition', { partitionName });
      }

      this.logger.info('Completed partition cleanup', {
        partitionsDropped: partitionsToDrop.length,
        retentionMonths
      });
    } catch (error) {
      this.logger.error('Failed to drop old partitions', {
        error: error instanceof Error ? error.message : error,
        retentionMonths
      });
      throw error;
    }
  }

  /**
   * Analyze audit log performance and suggest optimizations
   */
  async analyzePerformance(): Promise<{
    totalLogs: number;
    partitionCount: number;
    indexUsage: any[];
    slowQueries: any[];
    recommendations: string[];
  }> {
    try {
      // Get total log count
      const totalResult = await this.db.query('SELECT COUNT(*) as total FROM audit_logs');
      const totalLogs = parseInt(totalResult.rows[0].total);

      // Get partition count
      const partitionResult = await this.db.query(`
        SELECT COUNT(*) as count 
        FROM pg_tables 
        WHERE tablename LIKE 'audit_logs_y%' 
        AND schemaname = 'public'
      `);
      const partitionCount = parseInt(partitionResult.rows[0].count);

      // Get index usage statistics
      const indexResult = await this.db.query(`
        SELECT 
          schemaname,
          tablename,
          indexname,
          idx_scan,
          idx_tup_read,
          idx_tup_fetch
        FROM pg_stat_user_indexes 
        WHERE tablename LIKE 'audit_logs%'
        ORDER BY idx_scan DESC
      `);

      // Get slow query statistics (if pg_stat_statements is available)
      let slowQueries: any[] = [];
      try {
        const slowQueryResult = await this.db.query(`
          SELECT 
            query,
            calls,
            total_time,
            mean_time,
            rows
          FROM pg_stat_statements 
          WHERE query LIKE '%audit_logs%'
          ORDER BY mean_time DESC
          LIMIT 10
        `);
        slowQueries = slowQueryResult.rows;
      } catch (error) {
        // pg_stat_statements might not be available
        this.logger.debug('pg_stat_statements not available for slow query analysis');
      }

      // Generate recommendations
      const recommendations: string[] = [];
      
      if (totalLogs > 1000000) {
        recommendations.push('Consider implementing log archival for logs older than 1 year');
      }
      
      if (partitionCount < 12) {
        recommendations.push('Create more future partitions to ensure smooth operations');
      }

      const unusedIndexes = indexResult.rows.filter((row: any) => row.idx_scan === 0);
      if (unusedIndexes.length > 0) {
        recommendations.push(`Consider dropping unused indexes: ${unusedIndexes.map((i: any) => i.indexname).join(', ')}`);
      }

      this.logger.info('Completed performance analysis', {
        totalLogs,
        partitionCount,
        indexCount: indexResult.rows.length,
        slowQueryCount: slowQueries.length,
        recommendationCount: recommendations.length
      });

      return {
        totalLogs,
        partitionCount,
        indexUsage: indexResult.rows,
        slowQueries,
        recommendations
      };
    } catch (error) {
      this.logger.error('Failed to analyze performance', {
        error: error instanceof Error ? error.message : error
      });
      throw error;
    }
  }

  /**
   * Run all maintenance tasks
   */
  async runMaintenance(options: {
    createFuturePartitions?: boolean;
    cleanupOldLogs?: boolean;
    dropOldPartitions?: boolean;
    retentionDays?: number;
    retentionMonths?: number;
  } = {}): Promise<void> {
    const {
      createFuturePartitions = true,
      cleanupOldLogs = true,
      dropOldPartitions = true,
      retentionDays = 2555,
      retentionMonths = 84
    } = options;

    this.logger.info('Starting audit maintenance tasks', options);

    try {
      if (createFuturePartitions) {
        await this.createFuturePartitions();
      }

      if (cleanupOldLogs) {
        await this.cleanupOldLogs(retentionDays);
      }

      if (dropOldPartitions) {
        await this.dropOldPartitions(retentionMonths);
      }

      this.logger.info('Completed audit maintenance tasks');
    } catch (error) {
      this.logger.error('Failed to complete audit maintenance tasks', {
        error: error instanceof Error ? error.message : error
      });
      throw error;
    }
  }
}