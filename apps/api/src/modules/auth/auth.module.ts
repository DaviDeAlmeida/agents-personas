import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { EmailModule } from "../shared/infrastructure/email/email.module.js";
import { AuthenticateSession } from "./application/authenticate-session.use-case.js";
import { ConfirmAccount } from "./application/confirm-account.use-case.js";
import { CreateSession } from "./application/create-session.use-case.js";
import { IssueAccountConfirmation } from "./application/issue-account-confirmation.use-case.js";
import { RequestPasswordReset } from "./application/request-password-reset.use-case.js";
import { ResendAccountConfirmation } from "./application/resend-account-confirmation.use-case.js";
import { ResetPassword } from "./application/reset-password.use-case.js";
import { SignIn } from "./application/sign-in.use-case.js";
import { SignOut } from "./application/sign-out.use-case.js";
import { SignUp } from "./application/sign-up.use-case.js";
import { PASSWORD_HASHER } from "./domain/password-hasher.js";
import { SESSION_REPOSITORY } from "./domain/session.repository.js";
import { USER_TOKEN_REPOSITORY } from "./domain/user-token.repository.js";
import { USER_REPOSITORY } from "./domain/user.repository.js";
import { BcryptPasswordHasher } from "./infrastructure/bcrypt-password-hasher.js";
import { DrizzleSessionRepository } from "./infrastructure/drizzle-session.repository.js";
import { DrizzleUserTokenRepository } from "./infrastructure/drizzle-user-token.repository.js";
import { DrizzleUserRepository } from "./infrastructure/drizzle-user.repository.js";
import { BearerAuthGuard } from "./interface/http/bearer-auth.guard.js";
import { ConfirmAccountController } from "./interface/http/confirm-account.controller.js";
import { ForgotPasswordController } from "./interface/http/forgot-password.controller.js";
import { MeController } from "./interface/http/me.controller.js";
import { ResendConfirmationController } from "./interface/http/resend-confirmation.controller.js";
import { ResetPasswordController } from "./interface/http/reset-password.controller.js";
import { SignInController } from "./interface/http/sign-in.controller.js";
import { SignOutController } from "./interface/http/sign-out.controller.js";
import { SignUpController } from "./interface/http/sign-up.controller.js";

/** Registers the auth controllers (one per use case) and providers. */
@Module({
  imports: [EmailModule],
  controllers: [
    ConfirmAccountController,
    ForgotPasswordController,
    MeController,
    ResendConfirmationController,
    ResetPasswordController,
    SignInController,
    SignOutController,
    SignUpController,
  ],
  providers: [
    { provide: SESSION_REPOSITORY, useClass: DrizzleSessionRepository },
    { provide: USER_REPOSITORY, useClass: DrizzleUserRepository },
    { provide: USER_TOKEN_REPOSITORY, useClass: DrizzleUserTokenRepository },
    { provide: PASSWORD_HASHER, useClass: BcryptPasswordHasher },
    { provide: APP_GUARD, useClass: BearerAuthGuard },
    AuthenticateSession,
    ConfirmAccount,
    CreateSession,
    IssueAccountConfirmation,
    RequestPasswordReset,
    ResendAccountConfirmation,
    ResetPassword,
    SignIn,
    SignOut,
    SignUp,
  ],
  exports: [CreateSession, IssueAccountConfirmation],
})
export class AuthModule {}
