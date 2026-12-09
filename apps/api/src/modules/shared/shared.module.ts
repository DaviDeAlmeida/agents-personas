import { Module } from "@nestjs/common";
import { LoggingModule } from "./infrastructure/observability/logging.module.js";
import { HelloController } from "./interface/hello.controller.js";

@Module({
  imports: [LoggingModule],
  controllers: [HelloController],
})
export class SharedModule {}
