export const PASSWORD_HASHER = Symbol("PASSWORD_HASHER");

/** One-way password hashing (bcrypt with cost 12 in the app; ADR 0001, rule 5). */
export interface PasswordHasher {
  hash(password: string): Promise<string>;

  /**
   * Whether the password matches the hash. With no hash (the email has no account), compares the
   * password with a fixed hash of the same cost and resolves to false, so the response time does
   * not reveal accounts (006-sign-in, RN03).
   */
  verify(password: string, hash: string | null): Promise<boolean>;
}
