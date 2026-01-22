import { Router } from 'express';
import { AuditController } from '../controllers/audit.controller';

export function createAuditRoutes(auditController: AuditController): Router {
  const router = Router();

  // Get audit logs with query parameters
  router.get('/logs', auditController.getAuditLogs.bind(auditController));

  // Get specific audit log by ID
  router.get('/logs/:id', auditController.getAuditLogById.bind(auditController));

  // Get audit logs by correlation ID
  router.get('/logs/correlation/:correlationId', auditController.getAuditLogsByCorrelation.bind(auditController));

  // Get audit statistics
  router.get('/stats', auditController.getAuditStats.bind(auditController));

  return router;
}