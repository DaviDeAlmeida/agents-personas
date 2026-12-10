import { ManualDeferredTasks } from "./manual-deferred-tasks.js";

describe("ManualDeferredTasks", () => {
  it("holds the tasks until settle runs them in order", async () => {
    const tasks = new ManualDeferredTasks();
    const order: string[] = [];

    tasks.schedule("first", () => {
      order.push("first");
      tasks.schedule("third", () => {
        order.push("third");
      });
    });
    tasks.schedule("second", () => {
      order.push("second");
    });

    expect(tasks.pendingCount).toBe(2);
    expect(order).toEqual([]);

    await tasks.settle();

    expect(order).toEqual(["first", "second", "third"]);
    expect(tasks.pendingCount).toBe(0);
  });

  it("records a failing task without rejecting", async () => {
    const tasks = new ManualDeferredTasks();
    const error = new Error("boom");

    tasks.schedule("failing", () => Promise.reject(error));

    await expect(tasks.settle()).resolves.toBeUndefined();
    expect(tasks.failures).toEqual([{ task: "failing", error }]);
  });
});
