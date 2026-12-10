import { Module } from "@nestjs/common";
import { EmailModule } from "./modules/shared/infrastructure/email/email.module.js";
import { SharedModule } from "./modules/shared/shared.module.js";

@Module({
  imports: [SharedModule, EmailModule],
})
export class AppModule {}
