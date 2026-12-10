import { Module } from "@nestjs/common";
import { AuthModule } from "./modules/auth/auth.module.js";
import { DatabaseModule } from "./modules/shared/infrastructure/database/database.module.js";
import { SharedModule } from "./modules/shared/shared.module.js";

@Module({
  imports: [SharedModule, DatabaseModule, AuthModule],
})
export class AppModule {}
