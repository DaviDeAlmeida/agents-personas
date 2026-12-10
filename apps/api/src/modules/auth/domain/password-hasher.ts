export const PASSWORD_HASHER = Symbol("PASSWORD_HASHER");

/** One-way password hashing (bcrypt with cost 12 in the app; ADR 0001, rule 5). */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
}
