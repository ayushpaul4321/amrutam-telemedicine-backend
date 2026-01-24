import { EventEmitter } from 'events';

export interface ShutdownHandler {
  name: string;
  handler: () => Promise<void>;
  timeout?: number;
  priority?: number; // Lower numbers execute first
}

export interface ShutdownOptions {
  timeout: number;
  signals: string[];
  logger?: (message: string) => void;
}

export class GracefulShutdown extends EventEmitter {
  private handlers: ShutdownHandler[] = [];
  private isShuttingDown = false;
  private shutdownPromise?: Promise<void>;
  private options: ShutdownOptions;

  constructor(options: Partial<ShutdownOptions> = {}) {
    super();
    
    this.options = {
      timeout: 30000, // 30 seconds default
      signals: ['SIGTERM', 'SIGINT'],
      ...options
    };

    this.setupSignalHandlers();
  }

  private setupSignalHandlers(): void {
    this.options.signals.forEach(signal => {
      process.on(signal, () => {
        this.log(`Received ${signal}, starting graceful shutdown...`);
        this.shutdown().catch(error => {
          this.log(`Shutdown error: ${error.message}`);
          process.exit(1);
        });
      });
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      this.log(`Uncaught exception: ${error.message}`);
      this.shutdown().then(() => process.exit(1));
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason) => {
      this.log(`Unhandled rejection: ${reason}`);
      this.shutdown().then(() => process.exit(1));
    });
  }

  public register(handler: ShutdownHandler): void {
    if (this.isShuttingDown) {
      throw new Error('Cannot register shutdown handler during shutdown');
    }

    this.handlers.push({
      priority: 100, // Default priority
      timeout: 10000, // Default timeout
      ...handler
    });

    // Sort handlers by priority (lower numbers first)
    this.handlers.sort((a, b) => (a.priority || 100) - (b.priority || 100));
  }

  public async shutdown(): Promise<void> {
    if (this.isShuttingDown) {
      return this.shutdownPromise;
    }

    this.isShuttingDown = true;
    this.emit('shutdownStarted');

    this.shutdownPromise = this.executeShutdown();
    return this.shutdownPromise;
  }

  private async executeShutdown(): Promise<void> {
    const startTime = Date.now();
    this.log('Starting graceful shutdown...');

    // Create a timeout for the entire shutdown process
    const shutdownTimeout = setTimeout(() => {
      this.log(`Shutdown timeout reached (${this.options.timeout}ms), forcing exit`);
      process.exit(1);
    }, this.options.timeout);

    try {
      // Execute shutdown handlers in priority order
      for (const handler of this.handlers) {
        const handlerStartTime = Date.now();
        this.log(`Executing shutdown handler: ${handler.name}`);
        
        try {
          // Create timeout for individual handler
          const handlerTimeout = handler.timeout || 10000;
          await Promise.race([
            handler.handler(),
            this.createTimeoutPromise(handlerTimeout, handler.name)
          ]);
          
          const duration = Date.now() - handlerStartTime;
          this.log(`Shutdown handler '${handler.name}' completed in ${duration}ms`);
          this.emit('handlerCompleted', { name: handler.name, duration });
        } catch (error) {
          const duration = Date.now() - handlerStartTime;
          this.log(`Shutdown handler '${handler.name}' failed after ${duration}ms: ${error instanceof Error ? error.message : 'Unknown error'}`);
          this.emit('handlerFailed', { name: handler.name, error, duration });
          // Continue with other handlers even if one fails
        }
      }

      clearTimeout(shutdownTimeout);
      const totalDuration = Date.now() - startTime;
      this.log(`Graceful shutdown completed in ${totalDuration}ms`);
      this.emit('shutdownCompleted', { duration: totalDuration });
      
      // Don't exit in test environment
      if (process.env.NODE_ENV !== 'test') {
        process.exit(0);
      }
    } catch (error) {
      clearTimeout(shutdownTimeout);
      this.log(`Shutdown failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      this.emit('shutdownFailed', { error });
      
      // Don't exit in test environment
      if (process.env.NODE_ENV !== 'test') {
        process.exit(1);
      }
    }
  }

  private createTimeoutPromise(timeoutMs: number, handlerName: string): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Shutdown handler '${handlerName}' timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    });
  }

  private log(message: string): void {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}`;
    
    if (this.options.logger) {
      this.options.logger(logMessage);
    } else {
      console.log(logMessage);
    }
  }

  public isShutdownInProgress(): boolean {
    return this.isShuttingDown;
  }

  public getRegisteredHandlers(): string[] {
    return this.handlers.map(h => h.name);
  }

  // For testing purposes only
  public reset(): void {
    if (process.env.NODE_ENV === 'test') {
      this.isShuttingDown = false;
      this.shutdownPromise = undefined;
      this.handlers = [];
      this.removeAllListeners();
    }
  }
}

// Global graceful shutdown instance
let globalShutdown: GracefulShutdown;

export function getGlobalShutdown(options?: Partial<ShutdownOptions>): GracefulShutdown {
  if (!globalShutdown) {
    globalShutdown = new GracefulShutdown(options);
  }
  return globalShutdown;
}

export function resetGlobalShutdown(): void {
  if (process.env.NODE_ENV === 'test' && globalShutdown) {
    globalShutdown.reset();
    globalShutdown = undefined as any;
  }
}

// Common shutdown handlers
export const CommonShutdownHandlers = {
  // Database connection shutdown
  database: (db: { close: () => Promise<void> }): ShutdownHandler => ({
    name: 'database',
    priority: 10, // High priority - close database connections early
    timeout: 5000,
    handler: async () => {
      await db.close();
    }
  }),

  // HTTP server shutdown
  httpServer: (server: { close: (callback?: (err?: Error) => void) => void }): ShutdownHandler => ({
    name: 'httpServer',
    priority: 5, // Very high priority - stop accepting new connections first
    timeout: 10000,
    handler: async () => {
      return new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }
  }),

  // Redis connection shutdown
  redis: (redis: { quit: () => Promise<void> }): ShutdownHandler => ({
    name: 'redis',
    priority: 15,
    timeout: 3000,
    handler: async () => {
      await redis.quit();
    }
  }),

  // Event bus shutdown
  eventBus: (eventBus: { close: () => Promise<void> }): ShutdownHandler => ({
    name: 'eventBus',
    priority: 20,
    timeout: 5000,
    handler: async () => {
      await eventBus.close();
    }
  }),

  // Health checker shutdown
  healthChecker: (healthChecker: { stopPeriodicChecks: () => void }): ShutdownHandler => ({
    name: 'healthChecker',
    priority: 25,
    timeout: 1000,
    handler: async () => {
      healthChecker.stopPeriodicChecks();
    }
  }),

  // Generic cleanup handler
  cleanup: (name: string, cleanupFn: () => Promise<void>, priority = 50): ShutdownHandler => ({
    name,
    priority,
    timeout: 5000,
    handler: cleanupFn
  })
};