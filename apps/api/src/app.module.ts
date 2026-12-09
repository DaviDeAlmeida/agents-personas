import { Module } from "@nestjs/common";
import { SharedModule } from "./modules/shared/shared.module.js";

@Module({
  imports: [SharedModule],
})
export class AppModule {}
