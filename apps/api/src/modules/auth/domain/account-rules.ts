/**
 * Field rules of an account (004-sign-up, RN01 and RN02), shared by every auth endpoint that
 * receives a name or an email. Each check returns the en-US message of the first broken rule, or
 * null. The APP mirrors them in apps/app/src/lib/auth-fields.ts.
 */

export const NAME_MAX_CHARACTERS = 100;
export const EMAIL_MAX_CHARACTERS = 254;

/**
 * Copy of Zod's default email regex (`z.regexes.email`), which the APP uses, so both sides accept
 * the same addresses. A unit test checks that both agree on a set of addresses.
 */
export const EMAIL_PATTERN =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

/** RN01: names have the spaces at the ends removed. */
export function normalizeName(value: string): string {
  return value.trim();
}

/** RN01: required and at most 100 characters. `label` is the field label, e.g. "First name". */
export function nameError(label: string, name: string): string | null {
  if (name.length === 0) return `${label} is required.`;
  if ([...name].length > NAME_MAX_CHARACTERS) return "Must be 100 characters or fewer.";
  return null;
}

/** RN02: emails are trimmed and lowercased before validation and storage. */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** RN02: required, valid format and at most 254 characters. Expects a normalized email. */
export function emailError(email: string): string | null {
  if (email.length === 0) return "Email is required.";
  if ([...email].length > EMAIL_MAX_CHARACTERS) return "Must be 254 characters or fewer.";
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address.";
  return null;
}
