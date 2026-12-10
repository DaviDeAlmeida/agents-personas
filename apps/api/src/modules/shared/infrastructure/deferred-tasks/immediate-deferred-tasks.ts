import { Logger, type OnApplicationShutdown } from "@nestjs/common";
import { DeferredTasks, type DeferredTask } from "../../domain/deferred-tasks.js";

export interface DeferredTasksLogger {
  error(message: object): void;
}

/**
 * Starts each task with `setImmediate`. Nest writes the response in the promise chain that
 * follows the handler (microtasks), which drains before the event loop reaches the check phase,
 * so the task starts after the response was sent and the response never waits for it.
 *
 * Pending tasks are tracked: `settle` waits for them and so does the application shutdown.
 */
export class ImmediateDeferredTasks extends DeferredTasks implements OnApplicationShutdown {
  private readonly pending = new Set<Promise<void>>();

  constructor(private readonly logger: DeferredTasksLogger = new Logger(DeferredTasks.name)) {
    super();
  }

  schedule(name: string, task: DeferredTask): void {
    const run = new Promise<void>((resolve) => {
      setImmediate(() => {
        void this.execute(name, task).finally(resolve);
      });
    });
    this.pending.add(run);
    void run.finally(() => this.pending.delete(run));
  }

  async settle(): Promise<void> {
    while (this.pending.size > 0) {
      await Promise.all(this.pending);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.settle();
  }

  private async execute(name: string, task: DeferredTask): Promise<void> {
    try {
      await task();
    } catch (cause) {
      this.logger.error({
        msg: "deferred_task.failed",
        task: name,
        error: cause instanceof Error ? cause.message : String(cause),
      });
    }
  }
}
