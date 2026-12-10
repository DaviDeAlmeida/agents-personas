import { Inject, Injectable, Logger } from "@nestjs/common";
import { EmailService } from "../../shared/domain/email-service.js";
import { resolveAppUrl } from "../../shared/infrastructure/config/app-url.js";
import type { Account } from "../domain/account.js";
import { generateUserToken, hashUserToken, USER_TOKEN_TTL_MS } from "../domain/user-token.js";
import {
  USER_TOKEN_REPOSITORY,
  type UserTokenRepository,
} from "../domain/user-token.repository.js";
import { accountConfirmationEmail } from "./emails/account-confirmation.email.js";

export type AccountToConfirm = Pick<Account, "id" | "firstName" | "email">;

/**
 * Issues a new account confirmation link and emails it (`account-confirmation`):
 * 32-byte token, only its SHA-256 stored, valid for 24 h, replacing the unused links of the
 * account (RN07 to RN09). Used by sign-up and by resend-confirmation.
 *
 * A provider failure does not throw: the EmailService logs it and the person can ask for a new
 * link (003-email-service, RN03).
 */
@Injectable()
export class IssueAccountConfirmation {
  private readonly logger = new Logger(IssueAccountConfirmation.name);

  constructor(
    @Inject(USER_TOKEN_REPOSITORY) private readonly tokens: UserTokenRepository,
    private readonly email: EmailService,
  ) {}

  async execute(account: AccountToConfirm): Promise<void> {
    const token = generateUserToken();
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + USER_TOKEN_TTL_MS.email_confirmation);

    await this.tokens.replaceUnused({
      userId: account.id,
      purpose: "email_confirmation",
      tokenHash: hashUserToken(token),
      createdAt,
      expiresAt,
    });
    this.logger.log({ msg: "auth.confirmation_issued", userId: account.id });

    const confirmationUrl = `${resolveAppUrl()}/auth/confirm-account?token=${encodeURIComponent(token)}`;
    await this.email.send(
      accountConfirmationEmail({
        to: account.email,
        firstName: account.firstName,
        confirmationUrl,
      }),
    );
  }
}
