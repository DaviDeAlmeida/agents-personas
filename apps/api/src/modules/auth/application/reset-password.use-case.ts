import { Inject, Injectable, Logger } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import { EmailService } from "../../shared/domain/email-service.js";
import { PASSWORD_HASHER, type PasswordHasher } from "../domain/password-hasher.js";
import { hashUserToken } from "../domain/user-token.js";
import {
  USER_TOKEN_REPOSITORY,
  type UserTokenRepository,
} from "../domain/user-token.repository.js";
import { passwordChangedEmail } from "./emails/password-changed.email.js";

export interface ResetPasswordInput {
  /** The plain token of the emailed link. */
  token: string;
  /** Already checked against the password policy and the confirmation. */
  password: string;
}

export type ResetPasswordOutcome = "reset" | "rejected";

/**
 * Sets a new password through a `password_reset` link (009-reset-password):
 *
 * - the token works only once, for its purpose, before it expires (RN03); consuming it, storing
 *   the new bcrypt hash (RN05), confirming the account (FA04) and revoking the open session (RN06)
 *   happen in one transaction (RN04);
 * - no session is created (RN08);
 * - every reset emails `password-changed`; a failed email does not undo it (RN07, FA05).
 *
 * The new password is hashed before the transaction, so the slow bcrypt never holds the token row.
 * A refused token carries no reason for the caller; the reason is only logged.
 */
@Injectable()
export class ResetPassword {
  private readonly logger = new Logger(ResetPassword.name);
  private readonly resets: Counter;

  constructor(
    @Inject(USER_TOKEN_REPOSITORY) private readonly tokens: UserTokenRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    private readonly email: EmailService,
  ) {
    this.resets = metrics.getMeter("api").createCounter("auth_password_reset_total", {
      description: "Password reset attempts with a valid body, by outcome.",
    });
  }

  /** Resolves to whether the password was reset. */
  async execute({ token, password }: ResetPasswordInput): Promise<boolean> {
    const passwordHash = await this.passwordHasher.hash(password);
    const now = new Date();
    const result = await this.tokens.consumePasswordReset(hashUserToken(token), passwordHash, now);

    if (!result.reset) {
      this.logger.warn({ msg: "auth.password_reset_rejected", reason: result.reason });
      this.resets.add(1, { outcome: "rejected" satisfies ResetPasswordOutcome });
      return false;
    }

    const { account, confirmedEmail, revokedSessions } = result;
    this.logger.log({
      msg: "auth.password_reset",
      userId: account.id,
      confirmedEmail,
      revokedSessions,
    });
    this.resets.add(1, { outcome: "reset" satisfies ResetPasswordOutcome });

    await this.email.send(
      passwordChangedEmail({ to: account.email, firstName: account.firstName, changedAt: now }),
    );
    return true;
  }
}
