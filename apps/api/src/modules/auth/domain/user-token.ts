import { createHash, randomBytes } from "node:crypto";

/** Purpose of a single-use token sent by email (`user_tokens.purpose`). */
export type UserTokenPurpose = "email_confirmation" | "password_reset";

/** How long a token of each purpose is valid (ADR 0001, rule 7). */
export const USER_TOKEN_TTL_MS: Record<UserTokenPurpose, number> = {
  email_confirmation: 24 * 60 * 60 * 1000,
  password_reset: 60 * 60 * 1000,
};

const USER_TOKEN_BYTES = 32;

/** Single-use token: 32 random bytes in base64url (RN07). Only sent by email; never stored. */
export function generateUserToken(): string {
  return randomBytes(USER_TOKEN_BYTES).toString("base64url");
}

/** SHA-256 (hex) of a single-use token: the only form stored and looked up in `user_tokens`. */
export function hashUserToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Why a single-use token was refused (RN01). Only logged; never sent to the client (RN03). */
export type UserTokenRejection = "unknown" | "used" | "expired";

/** The state of a stored single-use token that decides whether it still works. */
export interface UserTokenState {
  purpose: UserTokenPurpose;
  usedAt: Date | null;
  expiresAt: Date;
}

/**
 * RN01: a token works only for its purpose, once, before it expires. Returns null when it works,
 * otherwise the reason it was refused. A token of another purpose counts as unknown.
 */
export function userTokenRejection(
  token: UserTokenState | null,
  purpose: UserTokenPurpose,
  now: Date,
): UserTokenRejection | null {
  if (token?.purpose !== purpose) return "unknown";
  if (token.usedAt) return "used";
  if (token.expiresAt.getTime() <= now.getTime()) return "expired";
  return null;
}
