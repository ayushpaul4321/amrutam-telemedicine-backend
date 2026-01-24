import { EventEmitter } from 'events';
export interface SagaStep<T = any, R = any> {
    name: string;
    execute: (context: T) => Promise<R>;
    compensate: (context: T, result?: R) => Promise<void>;
}
export interface SagaContext {
    [key: string]: any;
}
export interface SagaResult<T = any> {
    success: boolean;
    context: T;
    error?: Error;
    completedSteps: string[];
    compensatedSteps: string[];
}
export declare enum SagaState {
    PENDING = "PENDING",
    EXECUTING = "EXECUTING",
    COMPENSATING = "COMPENSATING",
    COMPLETED = "COMPLETED",
    FAILED = "FAILED",
    COMPENSATED = "COMPENSATED"
}
export declare class SagaExecutionError extends Error {
    step: string;
    originalError: Error;
    context: SagaContext;
    constructor(message: string, step: string, originalError: Error, context: SagaContext);
}
export declare class SagaCompensationError extends Error {
    step: string;
    originalError: Error;
    context: SagaContext;
    constructor(message: string, step: string, originalError: Error, context: SagaContext);
}
export declare class Saga<T extends SagaContext = SagaContext> extends EventEmitter {
    private sagaId;
    private steps;
    private state;
    private completedSteps;
    private stepResults;
    constructor(sagaId: string);
    addStep<R>(step: SagaStep<T, R>): this;
    execute(context: T): Promise<SagaResult<T>>;
    private compensate;
    private getCompensatedSteps;
    getState(): SagaState;
    getCompletedSteps(): string[];
    getStepResult(stepName: string): any;
}
export declare class SagaOrchestrator extends EventEmitter {
    private static instance;
    private activeSagas;
    private sagaHistory;
    static getInstance(): SagaOrchestrator;
    executeSaga<T extends SagaContext>(saga: Saga<T>, context: T): Promise<SagaResult<T>>;
    getActiveSagas(): string[];
    getSagaHistory(sagaId: string): SagaResult | undefined;
    getAllSagaHistory(): Map<string, SagaResult>;
}
export declare function createSaga<T extends SagaContext = SagaContext>(sagaId: string): Saga<T>;
export declare const SagaStepPatterns: {
    databaseOperation: <T extends SagaContext>(name: string, operation: (context: T) => Promise<any>, rollback: (context: T, result?: any) => Promise<void>) => SagaStep<T>;
    apiCall: <T extends SagaContext>(name: string, apiCall: (context: T) => Promise<any>, compensationCall: (context: T, result?: any) => Promise<void>) => SagaStep<T>;
    publishEvent: <T extends SagaContext>(name: string, publisher: (context: T) => Promise<any>, compensationPublisher: (context: T, result?: any) => Promise<void>) => SagaStep<T>;
};
//# sourceMappingURL=saga.d.ts.map