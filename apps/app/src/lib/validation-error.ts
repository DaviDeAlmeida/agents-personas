import { ApiError } from "./api-client";

/** One invalid field reported by the API. */
export interface FieldError {
  field: string;
  message: string;
}

const HTTP_BAD_REQUEST = 400;

function isFieldError(value: unknown): value is FieldError {
  if (typeof value !== "object" || value === null) return false;
  const { field, message } = value as Record<string, unknown>;
  return typeof field === "string" && typeof message === "string";
}

/**
 * The field errors of an API validation error (004-sign-up, RN10:
 * `400 { statusCode, message: "Validation failed", errors: [{ field, message }] }`), or null for
 * any other error. Forms show them under the matching fields, e.g. with React Hook Form's setError.
 */
export function getValidationErrors(error: unknown): FieldError[] | null {
  if (!(error instanceof ApiError) || error.status !== HTTP_BAD_REQUEST) return null;
  const body = error.body as { message?: unknown; errors?: unknown } | null;
  if (body?.message !== "Validation failed" || !Array.isArray(body.errors)) return null;
  const errors: unknown[] = body.errors;
  return errors.every(isFieldError) ? errors : null;
}
