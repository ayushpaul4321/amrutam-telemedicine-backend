"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RetryConditions = exports.RetryPolicy = exports.RetryError = void 0;
exports.withRetry = withRetry;
exports.retry = retry;
class RetryError extends Error {
    constructor(message, attempts, lastError) {
        super(message);
        this.attempts = attempts;
        this.lastError = lastError;
        this.name = 'RetryError';
    }
}
exports.RetryError = RetryError;
class RetryPolicy {
    constructor(options = {}) {
        this.options = options;
        this.options = { ...RetryPolicy.DEFAULT_OPTIONS, ...options };
    }
    async execute(operation) {
        const stats = {
            attempts: 0,
            totalDelay: 0,
            success: false
        };
        let lastError;
        for (let attempt = 1; attempt <= this.options.maxAttempts; attempt++) {
            stats.attempts = attempt;
            try {
                const result = await operation();
                stats.success = true;
                return result;
            }
            catch (error) {
                lastError = error;
                stats.lastError = lastError;
                // Check if we should retry this error
                if (!this.options.retryCondition(lastError)) {
                    throw lastError;
                }
                // Don't delay on the last attempt
                if (attempt === this.options.maxAttempts) {
                    break;
                }
                // Calculate delay for next attempt
                const delay = this.calculateDelay(attempt);
                stats.totalDelay += delay;
                // Call retry callback if provided
                if (this.options.onRetry) {
                    this.options.onRetry(lastError, attempt);
                }
                // Wait before next attempt
                await this.sleep(delay);
            }
        }
        throw new RetryError(`Operation failed after ${stats.attempts} attempts. Last error: ${lastError.message}`, stats.attempts, lastError);
    }
    calculateDelay(attempt) {
        // Calculate exponential backoff delay
        let delay = this.options.baseDelay * Math.pow(this.options.backoffMultiplier, attempt - 1);
        // Apply maximum delay limit
        delay = Math.min(delay, this.options.maxDelay);
        // Add jitter if enabled
        if (this.options.jitter) {
            delay = delay * (0.5 + Math.random() * 0.5);
        }
        return Math.floor(delay);
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
exports.RetryPolicy = RetryPolicy;
RetryPolicy.DEFAULT_OPTIONS = {
    maxAttempts: 3,
    baseDelay: 100,
    maxDelay: 5000,
    backoffMultiplier: 2,
    jitter: true,
    retryCondition: () => true
};
// Predefined retry conditions
exports.RetryConditions = {
    // Retry on network errors
    networkErrors: (error) => {
        const networkErrorCodes = ['ECONNRESET', 'ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT'];
        return networkErrorCodes.some(code => error.message.includes(code));
    },
    // Retry on HTTP 5xx errors
    serverErrors: (error) => {
        return error.status >= 500 && error.status < 600;
    },
    // Retry on specific database errors
    databaseErrors: (error) => {
        const retryableCodes = ['ECONNRESET', 'ENOTFOUND', 'ECONNREFUSED', 'connection terminated'];
        return retryableCodes.some(code => error.message.toLowerCase().includes(code.toLowerCase()));
    },
    // Retry on timeout errors
    timeoutErrors: (error) => {
        return error.message.toLowerCase().includes('timeout');
    },
    // Combine multiple conditions with OR logic
    any: (...conditions) => {
        return (error) => {
            return conditions.some(condition => condition(error));
        };
    },
    // Combine multiple conditions with AND logic
    all: (...conditions) => {
        return (error) => {
            return conditions.every(condition => condition(error));
        };
    }
};
// Utility function for simple retry with exponential backoff
async function withRetry(operation, options) {
    const retryPolicy = new RetryPolicy(options);
    return retryPolicy.execute(operation);
}
// Decorator for adding retry to class methods
function retry(options) {
    return function (target, propertyName, descriptor) {
        const method = descriptor.value;
        descriptor.value = async function (...args) {
            const retryPolicy = new RetryPolicy(options);
            return retryPolicy.execute(() => method.apply(this, args));
        };
        return descriptor;
    };
}
//# sourceMappingURL=retry.js.map