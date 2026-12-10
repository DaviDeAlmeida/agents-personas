/**
 * Password policy (004-sign-up, RN04): the single source of the rule in the APP, used by every
 * form that sets a new password (sign-up, reset-password). Mirrors the API's
 * apps/api/src/modules/auth/domain/password-policy.ts, with the same messages.
 *
 * - At least 8 characters; at most 72 bytes in UTF-8 (the bcrypt limit).
 * - At least one uppercase letter (A-Z), one number (0-9) and one symbol (neither letter nor number).
 * - Never trimmed.
 */

export const PASSWORD_MIN_CHARACTERS = 8;
export const PASSWORD_MAX_BYTES = 72;

/** Help text shown under new-password fields. */
export const PASSWORD_HINT =
  "At least 8 characters, with an uppercase letter, a number and a symbol.";

export const PASSWORD_MESSAGES = {
  required: "Password is required.",
  tooShort: "Password must be at least 8 characters.",
  tooLong: "Password must be 72 bytes or fewer.",
  weak: "Password must include an uppercase letter, a number and a symbol.",
} as const;

const UPPERCASE = /[A-Z]/;
const DIGIT = /[0-9]/;
const SYMBOL = /[^\p{L}\p{N}]/u;
const encoder = new TextEncoder();

/** Size of the password in UTF-8 bytes, the unit of the 72-byte bcrypt limit. */
export function passwordBytes(password: string): number {
  return encoder.encode(password).length;
}

/** The first rule the password breaks, as an en-US message, or null when it follows the policy. */
export function passwordPolicyError(password: string): string | null {
  if ([...password].length < PASSWORD_MIN_CHARACTERS) return PASSWORD_MESSAGES.tooShort;
  if (passwordBytes(password) > PASSWORD_MAX_BYTES) return PASSWORD_MESSAGES.tooLong;
  if (!UPPERCASE.test(password) || !DIGIT.test(password) || !SYMBOL.test(password)) {
    return PASSWORD_MESSAGES.weak;
  }
  return null;
}
