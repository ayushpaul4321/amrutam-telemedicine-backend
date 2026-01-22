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

export enum SagaState {
  PENDING = 'PENDING',
  EXECUTING = 'EXECUTING',
  COMPENSATING = 'COMPENSATING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  COMPENSATED = 'COMPENSATED'
}

export class SagaExecutionError extends Error {
  constructor(
    message: string,
    public step: string,
    public originalError: Error,
    public context: SagaContext
  ) {
    super(message);
    this.name = 'SagaExecutionError';
  }
}

export class SagaCompensationError extends Error {
  constructor(
    message: string,
    public step: string,
    public originalError: Error,
    public context: SagaContext
  ) {
    super(message);
    this.name = 'SagaCompensationError';
  }
}

export class Saga<T extends SagaContext = SagaContext> extends EventEmitter {
  private steps: SagaStep<T>[] = [];
  private state: SagaState = SagaState.PENDING;
  private completedSteps: string[] = [];
  private stepResults: Map<string, any> = new Map();

  constructor(private sagaId: string) {
    super();
  }

  public addStep<R>(step: SagaStep<T, R>): this {
    if (this.state !== SagaState.PENDING) {
      throw new Error('Cannot add steps to a saga that has already started execution');
    }
    this.steps.push(step);
    return this;
  }

  public async execute(context: T): Promise<SagaResult<T>> {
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
        } catch (error) {
          this.emit('stepFailed', { 
            sagaId: this.sagaId, 
            step: step.name, 
            error, 
            context 
          });
          
          // Start compensation
          await this.compensate(context, step.name, error as Error);
          
          return {
            success: false,
            context,
            error: new SagaExecutionError(
              `Saga execution failed at step: ${step.name}`,
              step.name,
              error as Error,
              context
            ),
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

    } catch (error) {
      this.state = SagaState.FAILED;
      this.emit('failed', { sagaId: this.sagaId, error, context });
      
      return {
        success: false,
        context,
        error: error as Error,
        completedSteps: this.completedSteps,
        compensatedSteps: this.getCompensatedSteps()
      };
    }
  }

  private async compensate(context: T, failedStep: string, originalError: Error): Promise<void> {
    this.state = SagaState.COMPENSATING;
    this.emit('compensationStarted', { sagaId: this.sagaId, failedStep, context });

    // Compensate completed steps in reverse order
    const stepsToCompensate = [...this.completedSteps].reverse();
    const compensatedSteps: string[] = [];

    for (const stepName of stepsToCompensate) {
      const step = this.steps.find(s => s.name === stepName);
      if (!step) continue;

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
      } catch (compensationError) {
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

  private getCompensatedSteps(): string[] {
    // This would be tracked during compensation
    // For now, return empty array as compensation tracking is handled in the compensate method
    return [];
  }

  public getState(): SagaState {
    return this.state;
  }

  public getCompletedSteps(): string[] {
    return [...this.completedSteps];
  }

  public getStepResult(stepName: string): any {
    return this.stepResults.get(stepName);
  }
}

// Saga orchestrator for managing multiple sagas
export class SagaOrchestrator extends EventEmitter {
  private static instance: SagaOrchestrator;
  private activeSagas = new Map<string, Saga>();
  private sagaHistory = new Map<string, SagaResult>();

  public static getInstance(): SagaOrchestrator {
    if (!SagaOrchestrator.instance) {
      SagaOrchestrator.instance = new SagaOrchestrator();
    }
    return SagaOrchestrator.instance;
  }

  public async executeSaga<T extends SagaContext>(
    saga: Saga<T>, 
    context: T
  ): Promise<SagaResult<T>> {
    const sagaId = (saga as any).sagaId;
    
    if (this.activeSagas.has(sagaId)) {
      throw new Error(`Saga with ID ${sagaId} is already executing`);
    }

    this.activeSagas.set(sagaId, saga as any);
    
    // Forward saga events
    saga.on('started', (event) => this.emit('sagaStarted', event));
    saga.on('completed', (event) => this.emit('sagaCompleted', event));
    saga.on('failed', (event) => this.emit('sagaFailed', event));
    saga.on('compensationCompleted', (event) => this.emit('sagaCompensated', event));

    try {
      const result = await saga.execute(context);
      this.sagaHistory.set(sagaId, result);
      return result;
    } finally {
      this.activeSagas.delete(sagaId);
    }
  }

  public getActiveSagas(): string[] {
    return Array.from(this.activeSagas.keys());
  }

  public getSagaHistory(sagaId: string): SagaResult | undefined {
    return this.sagaHistory.get(sagaId);
  }

  public getAllSagaHistory(): Map<string, SagaResult> {
    return new Map(this.sagaHistory);
  }
}

// Utility function to create a saga
export function createSaga<T extends SagaContext = SagaContext>(sagaId: string): Saga<T> {
  return new Saga<T>(sagaId);
}

// Common saga step patterns
export const SagaStepPatterns = {
  // Database operation with rollback
  databaseOperation: <T extends SagaContext>(
    name: string,
    operation: (context: T) => Promise<any>,
    rollback: (context: T, result?: any) => Promise<void>
  ): SagaStep<T> => ({
    name,
    execute: operation,
    compensate: rollback
  }),

  // HTTP API call with compensation
  apiCall: <T extends SagaContext>(
    name: string,
    apiCall: (context: T) => Promise<any>,
    compensationCall: (context: T, result?: any) => Promise<void>
  ): SagaStep<T> => ({
    name,
    execute: apiCall,
    compensate: compensationCall
  }),

  // Event publication with compensation
  publishEvent: <T extends SagaContext>(
    name: string,
    publisher: (context: T) => Promise<any>,
    compensationPublisher: (context: T, result?: any) => Promise<void>
  ): SagaStep<T> => ({
    name,
    execute: publisher,
    compensate: compensationPublisher
  })
};