import { EventEmitter } from 'events';
export interface ShutdownHandler {
    name: string;
    handler: () => Promise<void>;
    timeout?: number;
    priority?: number;
}
export interface ShutdownOptions {
    timeout: number;
    signals: string[];
    logger?: (message: string) => void;
}
export declare class GracefulShutdown extends EventEmitter {
    private handlers;
    private isShuttingDown;
    private shutdownPromise?;
    private options;
    constructor(options?: Partial<ShutdownOptions>);
    private setupSignalHandlers;
    register(handler: ShutdownHandler): void;
    shutdown(): Promise<void>;
    private executeShutdown;
    private createTimeoutPromise;
    private log;
    isShutdownInProgress(): boolean;
    getRegisteredHandlers(): string[];
    reset(): void;
}
export declare function getGlobalShutdown(options?: Partial<ShutdownOptions>): GracefulShutdown;
export declare function resetGlobalShutdown(): void;
export declare const CommonShutdownHandlers: {
    database: (db: {
        close: () => Promise<void>;
    }) => ShutdownHandler;
    httpServer: (server: {
        close: (callback?: (err?: Error) => void) => void;
    }) => ShutdownHandler;
    redis: (redis: {
        quit: () => Promise<void>;
    }) => ShutdownHandler;
    eventBus: (eventBus: {
        close: () => Promise<void>;
    }) => ShutdownHandler;
    healthChecker: (healthChecker: {
        stopPeriodicChecks: () => void;
    }) => ShutdownHandler;
    cleanup: (name: string, cleanupFn: () => Promise<void>, priority?: number) => ShutdownHandler;
};
//# sourceMappingURL=graceful-shutdown.d.ts.map