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

export type PasswordResetResult =
  | {
      reset: true;
      account: AccountProfile;
      /** Whether this reset confirmed an account that was not confirmed (FA04). */
      confirmedEmail: boolean;
      /** How many open sessions of the account were revoked (RN06). */
      revokedSessions: number;
    }
  | { reset: false; reason: UserTokenRejection };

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

  /**
   * Consumes a `password_reset` token and applies the reset, in a single transaction
   * (009-reset-password, RN04): marks the token used, stores the new password hash, fills
   * `email_confirmed_at` unless it is already set (FA04) and revokes the open sessions of the
   * account (RN06). The token is consumed only if it still works at `now` (RN03), so two
   * simultaneous calls never use it twice. When it does not work, nothing changes and the result
   * carries the reason.
   */
  consumePasswordReset(
    tokenHash: string,
    newPasswordHash: string,
    now: Date,
  ): Promise<PasswordResetResult>;
}
