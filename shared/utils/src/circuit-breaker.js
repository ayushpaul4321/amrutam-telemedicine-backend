"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CircuitBreakerRegistry = exports.CircuitBreaker = exports.CircuitBreakerError = exports.CircuitBreakerState = void 0;
const events_1 = require("events");
var CircuitBreakerState;
(function (CircuitBreakerState) {
    CircuitBreakerState["CLOSED"] = "CLOSED";
    CircuitBreakerState["OPEN"] = "OPEN";
    CircuitBreakerState["HALF_OPEN"] = "HALF_OPEN";
})(CircuitBreakerState || (exports.CircuitBreakerState = CircuitBreakerState = {}));
class CircuitBreakerError extends Error {
    constructor(message, circuitBreakerName) {
        super(message);
        this.circuitBreakerName = circuitBreakerName;
        this.name = 'CircuitBreakerError';
    }
}
exports.CircuitBreakerError = CircuitBreakerError;
class CircuitBreaker extends events_1.EventEmitter {
    constructor(options) {
        super();
        this.options = options;
        this.state = CircuitBreakerState.CLOSED;
        this.failures = 0;
        this.successes = 0;
        this.requests = 0;
        this.validateOptions();
    }
    validateOptions() {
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
    async execute(operation) {
        if (this.state === CircuitBreakerState.OPEN) {
            if (this.nextAttempt && Date.now() < this.nextAttempt.getTime()) {
                throw new CircuitBreakerError(`Circuit breaker is OPEN. Next attempt at ${this.nextAttempt.toISOString()}`, this.options.name);
            }
            this.state = CircuitBreakerState.HALF_OPEN;
            this.emit('stateChange', this.state);
        }
        this.requests++;
        try {
            const result = await operation();
            this.onSuccess();
            return result;
        }
        catch (error) {
            this.onFailure();
            throw error;
        }
    }
    onSuccess() {
        this.successes++;
        if (this.state === CircuitBreakerState.HALF_OPEN) {
            if (this.successes >= this.options.successThreshold) {
                this.reset();
            }
        }
        else if (this.state === CircuitBreakerState.CLOSED) {
            this.failures = 0;
        }
        this.emit('success', this.getStats());
    }
    onFailure() {
        this.failures++;
        this.lastFailureTime = new Date();
        if (this.state === CircuitBreakerState.HALF_OPEN) {
            this.trip();
        }
        else if (this.state === CircuitBreakerState.CLOSED) {
            if (this.failures >= this.options.failureThreshold) {
                this.trip();
            }
        }
        this.emit('failure', this.getStats());
    }
    trip() {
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
    reset() {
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
    getStats() {
        return {
            state: this.state,
            failures: this.failures,
            successes: this.successes,
            requests: this.requests,
            lastFailureTime: this.lastFailureTime,
            nextAttempt: this.nextAttempt
        };
    }
    forceOpen() {
        this.trip();
    }
    forceClose() {
        this.reset();
    }
    isOpen() {
        return this.state === CircuitBreakerState.OPEN;
    }
    isClosed() {
        return this.state === CircuitBreakerState.CLOSED;
    }
    isHalfOpen() {
        return this.state === CircuitBreakerState.HALF_OPEN;
    }
}
exports.CircuitBreaker = CircuitBreaker;
// Circuit breaker registry for managing multiple circuit breakers
class CircuitBreakerRegistry {
    constructor() {
        this.breakers = new Map();
    }
    static getInstance() {
        if (!CircuitBreakerRegistry.instance) {
            CircuitBreakerRegistry.instance = new CircuitBreakerRegistry();
        }
        return CircuitBreakerRegistry.instance;
    }
    register(name, options) {
        const breaker = new CircuitBreaker({ ...options, name });
        this.breakers.set(name, breaker);
        return breaker;
    }
    get(name) {
        return this.breakers.get(name);
    }
    getOrCreate(name, options) {
        let breaker = this.breakers.get(name);
        if (!breaker) {
            breaker = this.register(name, options);
        }
        return breaker;
    }
    getAllStats() {
        const stats = {};
        for (const [name, breaker] of this.breakers) {
            stats[name] = breaker.getStats();
        }
        return stats;
    }
    remove(name) {
        return this.breakers.delete(name);
    }
    clear() {
        this.breakers.clear();
    }
}
exports.CircuitBreakerRegistry = CircuitBreakerRegistry;
//# sourceMappingURL=circuit-breaker.js.map