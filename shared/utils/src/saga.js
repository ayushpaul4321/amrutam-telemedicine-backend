"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SagaStepPatterns = exports.SagaOrchestrator = exports.Saga = exports.SagaCompensationError = exports.SagaExecutionError = exports.SagaState = void 0;
exports.createSaga = createSaga;
const events_1 = require("events");
var SagaState;
(function (SagaState) {
    SagaState["PENDING"] = "PENDING";
    SagaState["EXECUTING"] = "EXECUTING";
    SagaState["COMPENSATING"] = "COMPENSATING";
    SagaState["COMPLETED"] = "COMPLETED";
    SagaState["FAILED"] = "FAILED";
    SagaState["COMPENSATED"] = "COMPENSATED";
})(SagaState || (exports.SagaState = SagaState = {}));
class SagaExecutionError extends Error {
    constructor(message, step, originalError, context) {
        super(message);
        this.step = step;
        this.originalError = originalError;
        this.context = context;
        this.name = 'SagaExecutionError';
    }
}
exports.SagaExecutionError = SagaExecutionError;
class SagaCompensationError extends Error {
    constructor(message, step, originalError, context) {
        super(message);
        this.step = step;
        this.originalError = originalError;
        this.context = context;
        this.name = 'SagaCompensationError';
    }
}
exports.SagaCompensationError = SagaCompensationError;
class Saga extends events_1.EventEmitter {
    constructor(sagaId) {
        super();
        this.sagaId = sagaId;
        this.steps = [];
        this.state = SagaState.PENDING;
        this.completedSteps = [];
        this.stepResults = new Map();
    }
    addStep(step) {
        if (this.state !== SagaState.PENDING) {
            throw new Error('Cannot add steps to a saga that has already started execution');
        }
        this.steps.push(step);
        return this;
    }
    async execute(context) {
        if (this.state !== SagaState.PENDING) {
            throw new Error('Saga has already been executed');
        }
        this.state = SagaState.EXECUTING;
        this.emit('started', { sagaId: this.sagaId, context });
        try {
            // Execute all steps in sequence
            for (const step of this.steps) {
                this.emit('stepStarted', { sagaId: this.sagaId, step: step.name, context });
                try {
                    const result = await step.execute(context);
                    this.stepResults.set(step.name, result);
                    this.completedSteps.push(step.name);
                    this.emit('stepCompleted', {
                        sagaId: this.sagaId,
                        step: step.name,
                        result,
                        context
                    });
                }
                catch (error) {
                    this.emit('stepFailed', {
                        sagaId: this.sagaId,
                        step: step.name,
                        error,
                        context
                    });
                    // Start compensation
                    await this.compensate(context, step.name, error);
                    return {
                        success: false,
                        context,
                        error: new SagaExecutionError(`Saga execution failed at step: ${step.name}`, step.name, error, context),
                        completedSteps: this.completedSteps,
                        compensatedSteps: this.getCompensatedSteps()
                    };
                }
            }
            this.state = SagaState.COMPLETED;
            this.emit('completed', { sagaId: this.sagaId, context });
            return {
                success: true,
                context,
                completedSteps: this.completedSteps,
                compensatedSteps: []
            };
        }
        catch (error) {
            this.state = SagaState.FAILED;
            this.emit('failed', { sagaId: this.sagaId, error, context });
            return {
                success: false,
                context,
                error: error,
                completedSteps: this.completedSteps,
                compensatedSteps: this.getCompensatedSteps()
            };
        }
    }
    async compensate(context, failedStep, originalError) {
        this.state = SagaState.COMPENSATING;
        this.emit('compensationStarted', { sagaId: this.sagaId, failedStep, context });
        // Compensate completed steps in reverse order
        const stepsToCompensate = [...this.completedSteps].reverse();
        const compensatedSteps = [];
        for (const stepName of stepsToCompensate) {
            const step = this.steps.find(s => s.name === stepName);
            if (!step)
                continue;
            try {
                this.emit('compensationStepStarted', {
                    sagaId: this.sagaId,
                    step: stepName,
                    context
                });
                const stepResult = this.stepResults.get(stepName);
                await step.compensate(context, stepResult);
                compensatedSteps.push(stepName);
                this.emit('compensationStepCompleted', {
                    sagaId: this.sagaId,
                    step: stepName,
                    context
                });
            }
            catch (compensationError) {
                this.emit('compensationStepFailed', {
                    sagaId: this.sagaId,
                    step: stepName,
                    error: compensationError,
                    context
                });
                // Log compensation failure but continue with other compensations
                console.error(`Compensation failed for step ${stepName}:`, compensationError);
            }
        }
        this.state = SagaState.COMPENSATED;
        this.emit('compensationCompleted', {
            sagaId: this.sagaId,
            compensatedSteps,
            context
        });
    }
    getCompensatedSteps() {
        // This would be tracked during compensation
        // For now, return empty array as compensation tracking is handled in the compensate method
        return [];
    }
    getState() {
        return this.state;
    }
    getCompletedSteps() {
        return [...this.completedSteps];
    }
    getStepResult(stepName) {
        return this.stepResults.get(stepName);
    }
}
exports.Saga = Saga;
// Saga orchestrator for managing multiple sagas
class SagaOrchestrator extends events_1.EventEmitter {
    constructor() {
        super(...arguments);
        this.activeSagas = new Map();
        this.sagaHistory = new Map();
    }
    static getInstance() {
        if (!SagaOrchestrator.instance) {
            SagaOrchestrator.instance = new SagaOrchestrator();
        }
        return SagaOrchestrator.instance;
    }
    async executeSaga(saga, context) {
        const sagaId = saga.sagaId;
        if (this.activeSagas.has(sagaId)) {
            throw new Error(`Saga with ID ${sagaId} is already executing`);
        }
        this.activeSagas.set(sagaId, saga);
        // Forward saga events
        saga.on('started', (event) => this.emit('sagaStarted', event));
        saga.on('completed', (event) => this.emit('sagaCompleted', event));
        saga.on('failed', (event) => this.emit('sagaFailed', event));
        saga.on('compensationCompleted', (event) => this.emit('sagaCompensated', event));
        try {
            const result = await saga.execute(context);
            this.sagaHistory.set(sagaId, result);
            return result;
        }
        finally {
            this.activeSagas.delete(sagaId);
        }
    }
    getActiveSagas() {
        return Array.from(this.activeSagas.keys());
    }
    getSagaHistory(sagaId) {
        return this.sagaHistory.get(sagaId);
    }
    getAllSagaHistory() {
        return new Map(this.sagaHistory);
    }
}
exports.SagaOrchestrator = SagaOrchestrator;
// Utility function to create a saga
function createSaga(sagaId) {
    return new Saga(sagaId);
}
// Common saga step patterns
exports.SagaStepPatterns = {
    // Database operation with rollback
    databaseOperation: (name, operation, rollback) => ({
        name,
        execute: operation,
        compensate: rollback
    }),
    // HTTP API call with compensation
    apiCall: (name, apiCall, compensationCall) => ({
        name,
        execute: apiCall,
        compensate: compensationCall
    }),
    // Event publication with compensation
    publishEvent: (name, publisher, compensationPublisher) => ({
        name,
        execute: publisher,
        compensate: compensationPublisher
    })
};
//# sourceMappingURL=saga.js.map