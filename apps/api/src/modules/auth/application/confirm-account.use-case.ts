import { Inject, Injectable, Logger } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import type { AccountProfile } from "../domain/session.js";
import { hashUserToken } from "../domain/user-token.js";
import {
  USER_TOKEN_REPOSITORY,
  type UserTokenRepository,
} from "../domain/user-token.repository.js";
import { CreateSession } from "./create-session.use-case.js";

export type ConfirmAccountResult =
  { confirmed: true; sessionToken: string; account: AccountProfile } | { confirmed: false };

/**
 * Confirms the account that owns an `email_confirmation` link and opens its session
 * (005-confirm-account):
 *
 * - the token works only once, for its purpose, before it expires (RN01), and consuming it and
 *   confirming the account happen in one transaction (RN02);
 * - the session comes from CreateSession, which revokes the open one (RN04);
 * - no email is sent (RN05).
 *
 * A refused token carries no reason for the caller (RN03); the reason is only logged.
 */
@Injectable()
export class ConfirmAccount {
  private readonly logger = new Logger(ConfirmAccount.name);
  private readonly confirmations: Counter;

  constructor(
    @Inject(USER_TOKEN_REPOSITORY) private readonly tokens: UserTokenRepository,
    private readonly createSession: CreateSession,
  ) {
    this.confirmations = metrics.getMeter("api").createCounter("auth_account_confirmation_total", {
      description: "Account confirmation attempts, by outcome.",
    });
  }

  async execute(token: string): Promise<ConfirmAccountResult> {
    const result = await this.tokens.consumeEmailConfirmation(hashUserToken(token), new Date());

    if (!result.confirmed) {
      this.logger.warn({ msg: "auth.confirmation_rejected", reason: result.reason });
      this.confirmations.add(1, { outcome: "rejected" });
      return { confirmed: false };
    }

    const session = await this.createSession.execute(result.account.id);
    this.logger.log({ msg: "auth.account_confirmed", userId: result.account.id });
    this.confirmations.add(1, { outcome: "confirmed" });
    return { confirmed: true, sessionToken: session.token, account: result.account };
  }
}
