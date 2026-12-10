import { z } from "zod";
import { PASSWORD_MESSAGES, passwordPolicyError } from "./password-policy";

/**
 * Zod fields of the auth forms (004-sign-up, RN01, RN02 and RN04), with the same rules and
 * en-US messages as the API (apps/api/src/modules/auth/domain/account-rules.ts). Compose them in
 * each form schema, e.g. `z.object({ email: emailField(), password: newPasswordField() })`.
 */

const NAME_MAX_CHARACTERS = 100;
const EMAIL_MAX_CHARACTERS = 254;

/** Same pattern as the API (Zod 4's default email regex). */
const EMAIL_PATTERN = z.regexes.email;

function check(message: string | null, ctx: z.RefinementCtx): void {
  if (message) ctx.addIssue({ code: "custom", message });
}

/** RN01: trimmed, required, at most 100 characters. `label` is the field label. */
export function nameField(label: string) {
  return z
    .string()
    .trim()
    .superRefine((name, ctx) => {
      if (name.length === 0) check(`${label} is required.`, ctx);
      else if ([...name].length > NAME_MAX_CHARACTERS) {
        check("Must be 100 characters or fewer.", ctx);
      }
    });
}

/** RN02: trimmed and lowercased, required, at most 254 characters and a valid format. */
export function emailField() {
  return z
    .string()
    .trim()
    .toLowerCase()
    .superRefine((email, ctx) => {
      if (email.length === 0) check("Email is required.", ctx);
      else if ([...email].length > EMAIL_MAX_CHARACTERS) {
        check("Must be 254 characters or fewer.", ctx);
      } else if (!EMAIL_PATTERN.test(email)) check("Enter a valid email address.", ctx);
    });
}

/** RN04: a new password that follows the password policy. Never trimmed. */
export function newPasswordField() {
  return z.string({ error: PASSWORD_MESSAGES.tooShort }).superRefine((password, ctx) => {
    check(passwordPolicyError(password), ctx);
  });
}
