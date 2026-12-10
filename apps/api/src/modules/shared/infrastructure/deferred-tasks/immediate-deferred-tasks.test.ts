import { ImmediateDeferredTasks, type DeferredTasksLogger } from "./immediate-deferred-tasks.js";

function setup() {
  const logger = { error: vi.fn() } satisfies DeferredTasksLogger;
  return { logger, tasks: new ImmediateDeferredTasks(logger) };
}

describe("ImmediateDeferredTasks", () => {
  it("does not run the task while the caller is still running", async () => {
    const { tasks } = setup();
    const task = vi.fn();

    tasks.schedule("probe", task);
    await Promise.resolve();

    expect(task).not.toHaveBeenCalled();
    await tasks.settle();
    expect(task).toHaveBeenCalledOnce();
  });

  it("settle waits for asynchronous tasks and for tasks scheduled by other tasks", async () => {
    const { tasks } = setup();
    const done: string[] = [];

    tasks.schedule("outer", async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      tasks.schedule("inner", async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        done.push("inner");
      });
      done.push("outer");
    });
    await tasks.settle();

    expect(done).toEqual(["outer", "inner"]);
  });

  it("logs a rejected task without rejecting settle", async () => {
    const { logger, tasks } = setup();

    tasks.schedule("send-email", () => Promise.reject(new Error("Provider unavailable")));

    await expect(tasks.settle()).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith({
      msg: "deferred_task.failed",
      task: "send-email",
      error: "Provider unavailable",
    });
  });

  it("logs a task that throws synchronously", async () => {
    const { logger, tasks } = setup();

    tasks.schedule("issue-token", () => {
      throw new Error("boom");
    });
    await tasks.settle();

    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ task: "issue-token", error: "boom" }),
    );
  });

  it("keeps running the other tasks when one fails", async () => {
    const { tasks } = setup();
    const ok = vi.fn();

    tasks.schedule("failing", () => Promise.reject(new Error("boom")));
    tasks.schedule("ok", ok);
    await tasks.settle();

    expect(ok).toHaveBeenCalledOnce();
  });

  it("waits for pending tasks when the application shuts down", async () => {
    const { tasks } = setup();
    const task = vi.fn();

    tasks.schedule("probe", task);
    await tasks.onApplicationShutdown();

    expect(task).toHaveBeenCalledOnce();
  });
});
