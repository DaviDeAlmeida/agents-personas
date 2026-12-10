import { Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import type { PasswordHasher } from "../domain/password-hasher.js";

/** bcrypt cost factor (ADR 0001, rule 5; 004-sign-up, RN05). */
export const BCRYPT_COST = 12;

/**
 * Fixed cost-12 hash of a random password nobody knows. Compared when the email has no account,
 * so that case costs the same bcrypt work as a wrong password (006-sign-in, RN03).
 */
const NO_ACCOUNT_HASH = "$2b$12$IwVtZlnk7D4P9fsp/tpAtuviWxTQ23Q2jWdhrNXOzcSI8aKu7o/2q";

@Injectable()
export class BcryptPasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_COST);
  }

  async verify(password: string, hash: string | null): Promise<boolean> {
    const matches = await bcrypt.compare(password, hash ?? NO_ACCOUNT_HASH);
    return hash !== null && matches;
  }
}
