import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthenticateSession } from "./application/authenticate-session.use-case.js";
import { CreateSession } from "./application/create-session.use-case.js";
import { SESSION_REPOSITORY } from "./domain/session.repository.js";
import { DrizzleSessionRepository } from "./infrastructure/drizzle-session.repository.js";
import { BearerAuthGuard } from "./interface/http/bearer-auth.guard.js";
import { MeController } from "./interface/http/me.controller.js";

/** Registers the auth controllers (one per use case) and providers. */
@Module({
  controllers: [MeController],
  providers: [
    { provide: SESSION_REPOSITORY, useClass: DrizzleSessionRepository },
    { provide: APP_GUARD, useClass: BearerAuthGuard },
    AuthenticateSession,
    CreateSession,
  ],
  exports: [CreateSession],
})
export class AuthModule {}
