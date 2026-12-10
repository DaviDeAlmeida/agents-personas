import type { Account, NewAccount } from "./account.js";

export const USER_REPOSITORY = Symbol("USER_REPOSITORY");

export interface UserRepository {
  /** Finds an account by its normalized email. */
  findByEmail(email: string): Promise<Account | null>;

  /**
   * Creates the account unless the email already belongs to one (unique `users.email`), in a
   * single statement, so concurrent sign-ups never create two accounts. Returns null when the
   * email was taken.
   */
  createIfEmailFree(account: NewAccount): Promise<Account | null>;
}
