import type { AccountProfile } from "./session.js";
import type { UserTokenPurpose, UserTokenRejection } from "./user-token.js";

export const USER_TOKEN_REPOSITORY = Symbol("USER_TOKEN_REPOSITORY");

export interface NewUserToken {
  userId: string;
  purpose: UserTokenPurpose;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
}

export type EmailConfirmationResult =
  { confirmed: true; account: AccountProfile } | { confirmed: false; reason: UserTokenRejection };

export interface UserTokenRepository {
  /**
   * Deletes the unused tokens of the same account and purpose and stores the new one, in a single
   * transaction (RN08): only the most recent link works.
   */
  replaceUnused(token: NewUserToken): Promise<void>;

  /**
   * Consumes an `email_confirmation` token and confirms its account, in a single transaction
   * (005-confirm-account, RN02): marks the token used and fills `email_confirmed_at` unless it is
   * already set (FA03). The token is consumed only if it still works at `now` (RN01), so two
   * simultaneous calls never consume it twice. When it does not work, nothing changes and the
   * result carries the reason.
   */
  consumeEmailConfirmation(tokenHash: string, now: Date): Promise<EmailConfirmationResult>;
}
