import { EventEmitter } from 'events';

export enum CircuitBreakerState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN'
}

export interface CircuitBreakerOptions {
  failureThreshold: number;
  resetTimeout: number;
  monitoringPeriod: number;
  successThreshold: number;
  name?: string;
}

export interface CircuitBreakerStats {
  state: CircuitBreakerState;
  failures: number;
  successes: number;
  requests: number;
  lastFailureTime?: Date;
  nextAttempt?: Date;
}

export class CircuitBreakerError extends Error {
  constructor(message: string, public circuitBreakerName?: string) {
    super(message);
    this.name = 'CircuitBreakerError';
  }
}

export class CircuitBreaker extends EventEmitter {
  private state: CircuitBreakerState = CircuitBreakerState.CLOSED;
  private failures = 0;
  private successes = 0;
  private requests = 0;
  private lastFailureTime?: Date;
  private nextAttempt?: Date;
  private resetTimer?: NodeJS.Timeout;

  constructor(private options: CircuitBreakerOptions) {
    super();
    this.validateOptions();
  }

  private validateOptions(): void {
    if (this.options.failureThreshold <= 0) {
      throw new Error('Failure threshold must be greater than 0');
    }
    if (this.options.resetTimeout <= 0) {
      throw new Error('Reset timeout must be greater than 0');
    }
    if (this.options.successThreshold <= 0) {
      throw new Error('Success threshold must be greater than 0');
    }
  }

  public async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === CircuitBreakerState.OPEN) {
      if (this.nextAttempt && Date.now() < this.nextAttempt.getTime()) {
        throw new CircuitBreakerError(
          `Circuit breaker is OPEN. Next attempt at ${this.nextAttempt.toISOString()}`,
          this.options.name
        );
      }
      this.state = CircuitBreakerState.HALF_OPEN;
      this.emit('stateChange', this.state);
    }

    this.requests++;

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.successes++;
    
    if (this.state === CircuitBreakerState.HALF_OPEN) {
      if (this.successes >= this.options.successThreshold) {
        this.reset();
      }
    } else if (this.state === CircuitBreakerState.CLOSED) {
      this.failures = 0;
    }

    this.emit('success', this.getStats());
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = new Date();

    if (this.state === CircuitBreakerState.HALF_OPEN) {
      this.trip();
    } else if (this.state === CircuitBreakerState.CLOSED) {
      if (this.failures >= this.options.failureThreshold) {
        this.trip();
      }
    }

    this.emit('failure', this.getStats());
  }

  private trip(): void {
    this.state = CircuitBreakerState.OPEN;
    this.nextAttempt = new Date(Date.now() + this.options.resetTimeout);
    this.successes = 0;

    if (this.resetTimer) {
      clearTimeout(this.resetTimer);
    }

    this.resetTimer = setTimeout(() => {
      this.state = CircuitBreakerState.HALF_OPEN;
      this.emit('stateChange', this.state);
    }, this.options.resetTimeout);

    this.emit('stateChange', this.state);
    this.emit('open', this.getStats());
  }

  private reset(): void {
    this.state = CircuitBreakerState.CLOSED;
    this.failures = 0;
    this.successes = 0;
    this.lastFailureTime = undefined;
    this.nextAttempt = undefined;

    if (this.resetTimer) {
      clearTimeout(this.resetTimer);
      this.resetTimer = undefined;
    }

    this.emit('stateChange', this.state);
    this.emit('close', this.getStats());
  }

  public getStats(): CircuitBreakerStats {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      requests: this.requests,
      lastFailureTime: this.lastFailureTime,
      nextAttempt: this.nextAttempt
    };
  }

  public forceOpen(): void {
    this.trip();
  }

  public forceClose(): void {
    this.reset();
  }

  public isOpen(): boolean {
    return this.state === CircuitBreakerState.OPEN;
  }

  public isClosed(): boolean {
    return this.state === CircuitBreakerState.CLOSED;
  }

  public isHalfOpen(): boolean {
    return this.state === CircuitBreakerState.HALF_OPEN;
  }
}

// Circuit breaker registry for managing multiple circuit breakers
export class CircuitBreakerRegistry {
  private static instance: CircuitBreakerRegistry;
  private breakers = new Map<string, CircuitBreaker>();

  public static getInstance(): CircuitBreakerRegistry {
    if (!CircuitBreakerRegistry.instance) {
      CircuitBreakerRegistry.instance = new CircuitBreakerRegistry();
    }
    return CircuitBreakerRegistry.instance;
  }

  public register(name: string, options: CircuitBreakerOptions): CircuitBreaker {
    const breaker = new CircuitBreaker({ ...options, name });
    this.breakers.set(name, breaker);
    return breaker;
  }

  public get(name: string): CircuitBreaker | undefined {
    return this.breakers.get(name);
  }

  public getOrCreate(name: string, options: CircuitBreakerOptions): CircuitBreaker {
    let breaker = this.breakers.get(name);
    if (!breaker) {
      breaker = this.register(name, options);
    }
    return breaker;
  }

  public getAllStats(): Record<string, CircuitBreakerStats> {
    const stats: Record<string, CircuitBreakerStats> = {};
    for (const [name, breaker] of this.breakers) {
      stats[name] = breaker.getStats();
    }
    return stats;
  }

  public remove(name: string): boolean {
    return this.breakers.delete(name);
  }

  public clear(): void {
    this.breakers.clear();
  }
}