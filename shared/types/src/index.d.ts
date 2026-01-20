export interface User {
    id: string;
    email: string;
    role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
    mfaEnabled: boolean;
    createdAt: Date;
    updatedAt: Date;
}
export interface Doctor {
    userId: string;
    specialization: string;
    licenseId: string;
    verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
    consultationFee: number;
    experience: number;
}
export interface AvailabilitySlot {
    id: string;
    doctorId: string;
    startTime: Date;
    endTime: Date;
    status: 'AVAILABLE' | 'BOOKED' | 'BLOCKED';
    version: number;
    createdAt: Date;
}
export interface Consultation {
    id: string;
    patientId: string;
    doctorId: string;
    slotId: string;
    status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
    scheduledAt: Date;
    completedAt?: Date;
    notes?: string;
    createdAt: Date;
}
export interface Prescription {
    id: string;
    consultationId: string;
    medication: string;
    dosage: string;
    duration: string;
    instructions: string;
    createdAt: Date;
}
export interface AuditLog {
    id: string;
    actorId: string;
    action: string;
    resource: string;
    resourceId: string;
    oldValues?: object;
    newValues?: object;
    ipAddress: string;
    userAgent: string;
    createdAt: Date;
}
export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    error?: {
        code: string;
        message: string;
        correlationId: string;
        details?: any;
    };
}
export interface PaginatedResponse<T> extends ApiResponse<T[]> {
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
export interface DatabaseConfig {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    ssl?: boolean;
    pool?: {
        min: number;
        max: number;
        idleTimeoutMillis: number;
        connectionTimeoutMillis: number;
    };
}
export interface JwtPayload {
    userId: string;
    email: string;
    role: User['role'];
    iat: number;
    exp: number;
}
export interface BookingRequest {
    doctorId: string;
    slotId: string;
    patientId: string;
    idempotencyKey: string;
}
export interface AvailabilityQuery {
    doctorId?: string;
    specialization?: string;
    startDate: Date;
    endDate: Date;
    status?: AvailabilitySlot['status'];
}
//# sourceMappingURL=index.d.ts.map