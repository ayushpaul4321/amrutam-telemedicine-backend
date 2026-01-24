import { DatabaseConnection } from './database';
export interface BackupConfig {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    backupDir: string;
    retentionDays: number;
    compressionLevel: number;
    walArchiveDir: string;
    walRetentionHours: number;
    crossRegionEnabled: boolean;
    crossRegionBucket?: string;
    crossRegionEndpoint?: string;
    crossRegionAccessKey?: string;
    crossRegionSecretKey?: string;
    encryptionEnabled: boolean;
    encryptionKey?: string;
    alertWebhook?: string;
    slackWebhook?: string;
}
export interface BackupMetadata {
    id: string;
    timestamp: Date;
    type: 'full' | 'incremental' | 'wal';
    size: number;
    checksum: string;
    encrypted: boolean;
    compressed: boolean;
    location: string;
    crossRegionLocation?: string;
    rpo: number;
    rto: number;
}
export interface RecoveryOptions {
    targetTime?: Date;
    targetLSN?: string;
    recoveryMode: 'immediate' | 'point-in-time' | 'latest';
    validateOnly?: boolean;
}
export declare class BackupService {
    private config;
    private db;
    private isRunning;
    private backupSchedule?;
    private walArchiveSchedule?;
    constructor(config: BackupConfig, db: DatabaseConnection);
    /**
     * Initialize backup service and start scheduled backups
     */
    initialize(): Promise<void>;
    /**
     * Create a full database backup
     */
    createFullBackup(): Promise<BackupMetadata>;
    /**
     * Create an incremental backup using WAL files
     */
    createIncrementalBackup(): Promise<BackupMetadata>;
    /**
     * Restore database from backup
     */
    restoreFromBackup(backupId: string, options?: RecoveryOptions): Promise<void>;
    /**
     * Test backup restoration without affecting production
     */
    testBackupRestoration(backupId: string): Promise<boolean>;
    /**
     * Get backup status and metrics
     */
    getBackupStatus(): Promise<any>;
    private ensureDirectories;
    private configureWALArchiving;
    private startScheduledBackups;
    private startWALCleanup;
    private generateBackupId;
    private buildPgDumpCommand;
    private compressBackup;
    private encryptBackup;
    private calculateChecksum;
    private estimateRTO;
    private replicateToRemote;
    private saveBackupMetadata;
    private getBackupMetadata;
    private listBackups;
    private cleanupOldBackups;
    private getCurrentWALPosition;
    private archiveCurrentWALs;
    private calculateWALChecksum;
    private listWALFiles;
    private calculateWALSize;
    private cleanupOldWALFiles;
    private replicateWALsToRemote;
    private validateBackupIntegrity;
    private restoreFullBackup;
    private restoreIncrementalBackup;
    private decryptBackup;
    private decompressBackup;
    private buildPgRestoreCommand;
    private performPointInTimeRecovery;
    private applyWALFiles;
    private createTestDatabase;
    private dropTestDatabase;
    private restoreToTestDatabase;
    private validateRestoredData;
    private sendNotification;
    /**
     * Shutdown backup service
     */
    shutdown(): Promise<void>;
}
//# sourceMappingURL=backup.d.ts.map