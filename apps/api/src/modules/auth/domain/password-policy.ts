/**
 * Password policy (ADR 0001, rule 5; 004-sign-up, RN04). The single source of the rule in the API:
 * sign-up and reset-password validate new passwords with it. The APP keeps its own copy with the
 * same messages in apps/app/src/lib/password-policy.ts.
 *
 * - At least 8 characters (which is also at least 8 bytes).
 * - At most 72 bytes in UTF-8: bcrypt ignores everything after byte 72.
 * - At least one uppercase letter (A-Z), one number (0-9) and one symbol (neither letter nor number).
 * - Never trimmed: spaces are part of the password and count as symbols.
 */

export const PASSWORD_MIN_CHARACTERS = 8;
export const PASSWORD_MAX_BYTES = 72;

export const PASSWORD_MESSAGES = {
  required: "Password is required.",
  tooShort: "Password must be at least 8 characters.",
  tooLong: "Password must be 72 bytes or fewer.",
  weak: "Password must include an uppercase letter, a number and a symbol.",
} as const;

const UPPERCASE = /[A-Z]/;
const DIGIT = /[0-9]/;
const SYMBOL = /[^\p{L}\p{N}]/u;

/** The first rule the password breaks, as an en-US message, or null when it follows the policy. */
export function passwordPolicyError(password: string): string | null {
  if ([...password].length < PASSWORD_MIN_CHARACTERS) return PASSWORD_MESSAGES.tooShort;
  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) return PASSWORD_MESSAGES.tooLong;
  if (!UPPERCASE.test(password) || !DIGIT.test(password) || !SYMBOL.test(password)) {
    return PASSWORD_MESSAGES.weak;
  }
  return null;
}
