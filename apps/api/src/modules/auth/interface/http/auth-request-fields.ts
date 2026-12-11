import { z } from "zod";
import {
  emailError,
  nameError,
  normalizeEmail,
  normalizeName,
} from "../../domain/account-rules.js";
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MESSAGES,
  passwordPolicyError,
} from "../../domain/password-policy.js";

/**
 * Zod fields of the auth request bodies, built on the domain rules. Compose them with `z.object`
 * and validate with ZodValidationPipe to get the standard 400 (RN10):
 *
 * ```ts
 * const signInBodySchema = z.object({ email: emailField(), password: ... });
 * ```
 */

function addMessage(message: string | null, ctx: z.RefinementCtx): void {
  if (message) ctx.addIssue({ code: "custom", message });
}

/** RN01: trimmed, required, at most 100 characters. `label` is the field label, e.g. "First name". */
export function nameField(label: string) {
  return z
    .string({ error: `${label} is required.` })
    .transform(normalizeName)
    .superRefine((name, ctx) => {
      addMessage(nameError(label, name), ctx);
    });
}

/** RN02: trimmed and lowercased, required, valid format, at most 254 characters. */
export function emailField() {
  return z
    .string({ error: "Email is required." })
    .transform(normalizeEmail)
    .superRefine((email, ctx) => {
      addMessage(emailError(email), ctx);
    });
}

/**
 * The password of an existing account (sign-in, 006-sign-in RN01): only required and at most 72
 * bytes, without the strength policy, which applies only to new passwords. Never trimmed.
 */
export function currentPasswordField() {
  return z
    .string({ error: PASSWORD_MESSAGES.required })
    .min(1, { error: PASSWORD_MESSAGES.required })
    .refine((password) => Buffer.byteLength(password, "utf8") <= PASSWORD_MAX_BYTES, {
      error: PASSWORD_MESSAGES.tooLong,
    });
}

const LINK_TOKEN_MAX_LENGTH = 128;

/** The token of an emailed single-use link (confirm-account, reset-password): 1 to 128 characters. */
export function linkTokenField() {
  return z
    .string({ error: "Token is required." })
    .min(1, { error: "Token is required." })
    .max(LINK_TOKEN_MAX_LENGTH, {
      error: `Token must be ${String(LINK_TOKEN_MAX_LENGTH)} characters or fewer.`,
    });
}

/** RN04: a new password that follows the password policy. Never trimmed. */
export function newPasswordField() {
  return z.string({ error: PASSWORD_MESSAGES.tooShort }).superRefine((password, ctx) => {
    addMessage(passwordPolicyError(password), ctx);
  });
}
