import { Inject, Injectable, Logger } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import { DeferredTasks } from "../../shared/domain/deferred-tasks.js";
import { EmailService } from "../../shared/domain/email-service.js";
import { resolveAppUrl } from "../../shared/infrastructure/config/app-url.js";
import { generateUserToken, hashUserToken, USER_TOKEN_TTL_MS } from "../domain/user-token.js";
import {
  USER_TOKEN_REPOSITORY,
  type UserTokenRepository,
} from "../domain/user-token.repository.js";
import { USER_REPOSITORY, type UserRepository } from "../domain/user.repository.js";
import { passwordResetEmail } from "./emails/password-reset.email.js";

export type PasswordResetRequestOutcome = "issued" | "no_account";

/**
 * Asks for a password reset link (008-forgot-password).
 *
 * `execute` only schedules the work and returns: looking the account up, issuing the token and
 * sending the email all happen after the response (RN03), so the caller gets the same answer in
 * the same time whether the email has an account or not (RN02).
 *
 * The deferred work, for an account (confirmed or not, RN07): a 32-byte token, only its SHA-256
 * stored with `purpose = password_reset`, valid for 1 h, replacing the unused reset links of the
 * account (RN04, RN05), and the `password-reset` email with `APP_URL/auth/reset-password?token=`
 * (RN06). Without an account nothing is stored or sent (FA01). The password and the sessions of
 * the account never change here (RN08). A provider failure is logged by the EmailService (FA03).
 */
@Injectable()
export class RequestPasswordReset {
  private readonly logger = new Logger(RequestPasswordReset.name);
  private readonly requests: Counter;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(USER_TOKEN_REPOSITORY) private readonly tokens: UserTokenRepository,
    private readonly email: EmailService,
    private readonly deferredTasks: DeferredTasks,
  ) {
    this.requests = metrics.getMeter("api").createCounter("auth_password_reset_request_total", {
      description: "Valid password reset requests, by outcome.",
    });
  }

  /** @param email already trimmed and lowercased (004-sign-up, RN02). */
  execute(email: string): void {
    this.deferredTasks.schedule("send-password-reset-email", () => this.issue(email));
  }

  private async issue(email: string): Promise<void> {
    const account = await this.users.findByEmail(email);
    if (!account) {
      this.record("no_account");
      return;
    }

    const token = generateUserToken();
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + USER_TOKEN_TTL_MS.password_reset);
    await this.tokens.replaceUnused({
      userId: account.id,
      purpose: "password_reset",
      tokenHash: hashUserToken(token),
      createdAt,
      expiresAt,
    });
    this.record("issued", account.id);

    const resetUrl = `${resolveAppUrl()}/auth/reset-password?token=${encodeURIComponent(token)}`;
    await this.email.send(
      passwordResetEmail({ to: account.email, firstName: account.firstName, resetUrl }),
    );
  }

  private record(outcome: PasswordResetRequestOutcome, userId?: string): void {
    const msg = "auth.password_reset_requested";
    this.logger.log(userId ? { msg, outcome, userId } : { msg, outcome });
    this.requests.add(1, { outcome });
  }
}
