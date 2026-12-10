import { Global, Module } from "@nestjs/common";
import { DeferredTasks } from "../../domain/deferred-tasks.js";
import { ImmediateDeferredTasks } from "./immediate-deferred-tasks.js";

/**
 * Global: any module can inject DeferredTasks without importing this module.
 * In tests, replace it with `overrideProvider(DeferredTasks).useValue(new ManualDeferredTasks())`
 * or get the real one and `await deferredTasks.settle()` before asserting.
 */
@Global()
@Module({
  providers: [{ provide: DeferredTasks, useFactory: () => new ImmediateDeferredTasks() }],
  exports: [DeferredTasks],
})
export class DeferredTasksModule {}
