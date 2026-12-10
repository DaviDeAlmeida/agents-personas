import type { UserTokenPurpose } from "./user-token.js";

export const USER_TOKEN_REPOSITORY = Symbol("USER_TOKEN_REPOSITORY");

export interface NewUserToken {
  userId: string;
  purpose: UserTokenPurpose;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface UserTokenRepository {
  /**
   * Deletes the unused tokens of the same account and purpose and stores the new one, in a single
   * transaction (RN08): only the most recent link works.
   */
  replaceUnused(token: NewUserToken): Promise<void>;
}
