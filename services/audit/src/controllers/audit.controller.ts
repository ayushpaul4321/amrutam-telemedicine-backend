import { Request, Response } from 'express';
import winston from 'winston';
import { AuditRepository } from '../repositories/audit.repository';
import { AuditQuery } from '../types';

export class AuditController {
  private auditRepository: AuditRepository;
  private logger: winston.Logger;

  constructor(auditRepository: AuditRepository, logger: winston.Logger) {
    this.auditRepository = auditRepository;
    this.logger = logger;
  }

  async getAuditLogs(req: Request, res: Response): Promise<void> {
    try {
      const query: AuditQuery = {
        actorId: req.query.actorId as string,
        action: req.query.action as string,
        resource: req.query.resource as string,
        resourceId: req.query.resourceId as string,
        correlationId: req.query.correlationId as string,
        startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
        endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0
      };

      const result = await this.auditRepository.findByQuery(query);

      this.logger.info('Audit logs retrieved', {
        query,
        totalResults: result.total,
        returnedResults: result.logs.length,
        correlationId: req.headers['x-correlation-id']
      });

      res.json({
        success: true,
        data: {
          logs: result.logs,
          total: result.total,
          limit: query.limit,
          offset: query.offset
        }
      });
    } catch (error) {
      this.logger.error('Error retrieving audit logs', {
        error: error instanceof Error ? error.message : error,
        query: req.query,
        correlationId: req.headers['x-correlation-id']
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getAuditLogById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const auditLog = await this.auditRepository.findById(id);

      if (!auditLog) {
        res.status(404).json({
          success: false,
          error: 'Audit log not found'
        });
        return;
      }

      this.logger.info('Audit log retrieved by ID', {
        auditLogId: id,
        correlationId: req.headers['x-correlation-id']
      });

      res.json({
        success: true,
        data: auditLog
      });
    } catch (error) {
      this.logger.error('Error retrieving audit log by ID', {
        error: error instanceof Error ? error.message : error,
        auditLogId: req.params.id,
        correlationId: req.headers['x-correlation-id']
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getAuditLogsByCorrelation(req: Request, res: Response): Promise<void> {
    try {
      const { correlationId } = req.params;
      const auditLogs = await this.auditRepository.findByCorrelationId(correlationId);

      this.logger.info('Audit logs retrieved by correlation ID', {
        correlationId,
        totalResults: auditLogs.length,
        requestCorrelationId: req.headers['x-correlation-id']
      });

      res.json({
        success: true,
        data: {
          logs: auditLogs,
          total: auditLogs.length,
          correlationId
        }
      });
    } catch (error) {
      this.logger.error('Error retrieving audit logs by correlation ID', {
        error: error instanceof Error ? error.message : error,
        correlationId: req.params.correlationId,
        requestCorrelationId: req.headers['x-correlation-id']
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getAuditStats(req: Request, res: Response): Promise<void> {
    try {
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;

      const stats = await this.auditRepository.getStats(startDate, endDate);

      this.logger.info('Audit statistics retrieved', {
        startDate,
        endDate,
        totalLogs: stats.totalLogs,
        correlationId: req.headers['x-correlation-id']
      });

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      this.logger.error('Error retrieving audit statistics', {
        error: error instanceof Error ? error.message : error,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
        correlationId: req.headers['x-correlation-id']
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }
}