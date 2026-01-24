import { BackupService, BackupMetadata } from './backup';
import { DatabaseConnection } from './database';
export interface DisasterRecoveryConfig {
    rpoMinutes: number;
    rtoMinutes: number;
    primaryRegion: string;
    secondaryRegion: string;
    autoFailoverEnabled: boolean;
    failoverThresholdMinutes: number;
    healthCheckIntervalSeconds: number;
    alertingEnabled: boolean;
    escalationDelayMinutes: number;
    testScheduleCron: string;
    testRetentionDays: number;
}
export interface DisasterRecoveryStatus {
    primaryHealthy: boolean;
    secondaryHealthy: boolean;
    lastBackup: BackupMetadata | null;
    rpoCompliance: boolean;
    rtoCompliance: boolean;
    failoverReady: boolean;
    lastTestResult: TestResult | null;
}
export interface TestResult {
    id: string;
    timestamp: Date;
    type: 'backup' | 'restore' | 'failover' | 'full-dr';
    success: boolean;
    duration: number;
    rpoAchieved: number;
    rtoAchieved: number;
    issues: string[];
    recommendations: string[];
}
export interface FailoverResult {
    success: boolean;
    startTime: Date;
    endTime: Date;
    duration: number;
    steps: FailoverStep[];
    rollbackPlan?: string;
}
export interface FailoverStep {
    step: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    startTime?: Date;
    endTime?: Date;
    duration?: number;
    error?: string;
}
export declare class DisasterRecoveryService {
    private config;
    private backupService;
    private primaryDb;
    private secondaryDb?;
    private healthCheck;
    private isFailoverInProgress;
    private monitoringInterval?;
    private testSchedule?;
    constructor(config: DisasterRecoveryConfig, backupService: BackupService, primaryDb: DatabaseConnection, secondaryDb?: DatabaseConnection);
    /**
     * Initialize disaster recovery service
     */
    initialize(): Promise<void>;
    /**
     * Get current disaster recovery status
     */
    getStatus(): Promise<DisasterRecoveryStatus>;
    /**
     * Perform automated failover to secondary region
     */
    performFailover(reason?: string): Promise<FailoverResult>;
    /**
     * Test disaster recovery procedures
     */
    testDisasterRecovery(testType?: 'backup' | 'restore' | 'failover' | 'full-dr'): Promise<TestResult>;
    /**
     * Generate disaster recovery runbook
     */
    generateRunbook(): string;
    private startContinuousMonitoring;
    private scheduleAutomatedTesting;
    private validateConfiguration;
    private checkPrimaryHealth;
    private checkSecondaryHealth;
    private checkRPOCompliance;
    private checkRTOCompliance;
    private executeFailoverStep;
    private validateSecondaryReadiness;
    private stopPrimaryConnections;
    private ensureDataConsistency;
    private promoteSecondaryToPrimary;
    private updateDNSAndLoadBalancer;
    private validateNewPrimary;
    private startApplicationServices;
    private generateRollbackPlan;
    private attemptRollback;
    private testBackupProcedures;
    private testRestoreProcedures;
    private testFailoverProcedures;
    private testFullDisasterRecovery;
    private generateTestId;
    private getLastTestResult;
    private saveTestResult;
    private sendComplianceAlert;
    private notifyFailoverComplete;
    private notifyFailoverFailed;
    /**
     * Shutdown disaster recovery service
     */
    shutdown(): Promise<void>;
}
//# sourceMappingURL=disaster-recovery.d.ts.map