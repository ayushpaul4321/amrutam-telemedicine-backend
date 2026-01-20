export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  resource: string;
  resourceId: string;
  oldValues?: any;
  newValues?: any;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  correlationId: string;
  eventId?: string;
  encrypted: boolean;
  createdAt: Date;
}

export interface AuditLogCreate {
  actorId: string;
  action: string;
  resource: string;
  resourceId: string;
  oldValues?: any;
  newValues?: any;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  correlationId: string;
  eventId?: string;
}

export interface AuditQuery {
  actorId?: string;
  action?: string;
  resource?: string;
  resourceId?: string;
  startDate?: Date;
  endDate?: Date;
  correlationId?: string;
  limit?: number;
  offset?: number;
}

export interface AuditStats {
  totalLogs: number;
  logsByAction: Record<string, number>;
  logsByResource: Record<string, number>;
  logsByActor: Record<string, number>;
  dateRange: {
    earliest: Date;
    latest: Date;
  };
}