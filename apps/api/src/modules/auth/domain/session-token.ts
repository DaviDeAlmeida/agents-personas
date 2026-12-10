import { createHash, randomBytes } from "node:crypto";

const SESSION_TOKEN_BYTES = 32;

/** Opaque session token: 32 random bytes in base64url (ADR 0001, rule 1). Never stored. */
export function generateSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString("base64url");
}

/** SHA-256 (hex) of a session token: the only form stored and looked up in the database. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
