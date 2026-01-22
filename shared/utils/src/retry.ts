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

export class RetryError extends Error {
  constructor(
    message: string,
    public attempts: number,
    public lastError: Error
  ) {
    super(message);
    this.name = 'RetryError';
  }
}

export class RetryPolicy {
  private static readonly DEFAULT_OPTIONS: RetryOptions = {
    maxAttempts: 3,
    baseDelay: 100,
    maxDelay: 5000,
    backoffMultiplier: 2,
    jitter: true,
    retryCondition: () => true
  };

  constructor(private options: Partial<RetryOptions> = {}) {
    this.options = { ...RetryPolicy.DEFAULT_OPTIONS, ...options };
  }

  public async execute<T>(operation: () => Promise<T>): Promise<T> {
    const stats: RetryStats = {
      attempts: 0,
      totalDelay: 0,
      success: false
    };

    let lastError: Error;

    for (let attempt = 1; attempt <= this.options.maxAttempts!; attempt++) {
      stats.attempts = attempt;

      try {
        const result = await operation();
        stats.success = true;
        return result;
      } catch (error) {
        lastError = error as Error;
        stats.lastError = lastError;

        // Check if we should retry this error
        if (!this.options.retryCondition!(lastError)) {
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

    throw new RetryError(
      `Operation failed after ${stats.attempts} attempts. Last error: ${lastError!.message}`,
      stats.attempts,
      lastError!
    );
  }

  private calculateDelay(attempt: number): number {
    // Calculate exponential backoff delay
    let delay = this.options.baseDelay! * Math.pow(this.options.backoffMultiplier!, attempt - 1);
    
    // Apply maximum delay limit
    delay = Math.min(delay, this.options.maxDelay!);
    
    // Add jitter if enabled
    if (this.options.jitter) {
      delay = delay * (0.5 + Math.random() * 0.5);
    }
    
    return Math.floor(delay);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Predefined retry conditions
export const RetryConditions = {
  // Retry on network errors
  networkErrors: (error: Error): boolean => {
    const networkErrorCodes = ['ECONNRESET', 'ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT'];
    return networkErrorCodes.some(code => error.message.includes(code));
  },

  // Retry on HTTP 5xx errors
  serverErrors: (error: any): boolean => {
    return error.status >= 500 && error.status < 600;
  },

  // Retry on specific database errors
  databaseErrors: (error: Error): boolean => {
    const retryableCodes = ['ECONNRESET', 'ENOTFOUND', 'ECONNREFUSED', 'connection terminated'];
    return retryableCodes.some(code => error.message.toLowerCase().includes(code.toLowerCase()));
  },

  // Retry on timeout errors
  timeoutErrors: (error: Error): boolean => {
    return error.message.toLowerCase().includes('timeout');
  },

  // Combine multiple conditions with OR logic
  any: (...conditions: Array<(error: Error) => boolean>) => {
    return (error: Error): boolean => {
      return conditions.some(condition => condition(error));
    };
  },

  // Combine multiple conditions with AND logic
  all: (...conditions: Array<(error: Error) => boolean>) => {
    return (error: Error): boolean => {
      return conditions.every(condition => condition(error));
    };
  }
};

// Utility function for simple retry with exponential backoff
export async function withRetry<T>(
  operation: () => Promise<T>,
  options?: Partial<RetryOptions>
): Promise<T> {
  const retryPolicy = new RetryPolicy(options);
  return retryPolicy.execute(operation);
}

// Decorator for adding retry to class methods
export function retry(options?: Partial<RetryOptions>) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;
    
    descriptor.value = async function (...args: any[]) {
      const retryPolicy = new RetryPolicy(options);
      return retryPolicy.execute(() => method.apply(this, args));
    };
    
    return descriptor;
  };
}