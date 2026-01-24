export interface RetryOptions {
    maxAttempts: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
    jitter: boolean;
    retryCondition?: (error: Error) => boolean;
    onRetry?: (error: Error, attempt: number) => void;
}
export interface RetryStats {
    attempts: number;
    totalDelay: number;
    lastError?: Error;
    success: boolean;
}
export declare class RetryError extends Error {
    attempts: number;
    lastError: Error;
    constructor(message: string, attempts: number, lastError: Error);
}
export declare class RetryPolicy {
    private options;
    private static readonly DEFAULT_OPTIONS;
    constructor(options?: Partial<RetryOptions>);
    execute<T>(operation: () => Promise<T>): Promise<T>;
    private calculateDelay;
    private sleep;
}
export declare const RetryConditions: {
    networkErrors: (error: Error) => boolean;
    serverErrors: (error: any) => boolean;
    databaseErrors: (error: Error) => boolean;
    timeoutErrors: (error: Error) => boolean;
    any: (...conditions: Array<(error: Error) => boolean>) => (error: Error) => boolean;
    all: (...conditions: Array<(error: Error) => boolean>) => (error: Error) => boolean;
};
export declare function withRetry<T>(operation: () => Promise<T>, options?: Partial<RetryOptions>): Promise<T>;
export declare function retry(options?: Partial<RetryOptions>): (target: any, propertyName: string, descriptor: PropertyDescriptor) => PropertyDescriptor;
//# sourceMappingURL=retry.d.ts.map