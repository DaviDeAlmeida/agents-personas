import { DeferredTasks, type DeferredTask } from "../domain/deferred-tasks.js";

/**
 * Test double for DeferredTasks: tasks only run when the test calls `settle()`, which makes it
 * possible to assert on the response before any deferred side effect happened.
 * Like the real implementation, a failing task never rejects; its error is kept in `failures`.
 */
export class ManualDeferredTasks extends DeferredTasks {
  private readonly queue: { name: string; task: DeferredTask }[] = [];
  readonly failures: { task: string; error: unknown }[] = [];

  get pendingCount(): number {
    return this.queue.length;
  }

  schedule(name: string, task: DeferredTask): void {
    this.queue.push({ name, task });
  }

  /** Runs every pending task, including tasks scheduled while running, in order. */
  async settle(): Promise<void> {
    for (let next = this.queue.shift(); next; next = this.queue.shift()) {
      try {
        await next.task();
      } catch (error) {
        this.failures.push({ task: next.name, error });
      }
    }
  }
}
