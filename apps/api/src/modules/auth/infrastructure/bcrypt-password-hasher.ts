import { Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import type { PasswordHasher } from "../domain/password-hasher.js";

/** bcrypt cost factor (ADR 0001, rule 5; 004-sign-up, RN05). */
export const BCRYPT_COST = 12;

@Injectable()
export class BcryptPasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_COST);
  }
}
