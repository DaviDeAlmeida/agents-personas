/** An account as the auth use cases need it. Never carries the password hash. */
export interface Account {
  id: string;
  firstName: string;
  lastName: string;
  /** Trimmed and lowercased (RN02). */
  email: string;
  /** Null while the account is pending confirmation. */
  emailConfirmedAt: Date | null;
}

/** Data of an account to create. The password is already hashed. */
export interface NewAccount {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
}
