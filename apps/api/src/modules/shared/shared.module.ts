import { Module } from "@nestjs/common";
import { DeferredTasksModule } from "./infrastructure/deferred-tasks/deferred-tasks.module.js";
import { LoggingModule } from "./infrastructure/observability/logging.module.js";
import { HelloController } from "./interface/hello.controller.js";

@Module({
  imports: [LoggingModule, DeferredTasksModule],
  controllers: [HelloController],
})
export class SharedModule {}
