import type { PipeTransform } from "@nestjs/common";
import type { z } from "zod";
import { type FieldError, ValidationFailedException } from "./validation-failed.exception.js";

const BODY_FIELD = "body";
const NOT_AN_OBJECT = "Request body must be a JSON object.";

/**
 * Validates a request body with a Zod schema and returns the parsed value (with the schema's
 * transforms applied, e.g. trimmed and lowercased emails). An invalid body becomes a 400 in the
 * standard format (ValidationFailedException, RN10), with the first error of each field.
 *
 * ```ts
 * @Post()
 * signUp(@Body(new ZodValidationPipe(signUpBodySchema)) body: SignUpBody) { ... }
 * ```
 */
export class ZodValidationPipe<Schema extends z.ZodType> implements PipeTransform<
  unknown,
  z.output<Schema>
> {
  constructor(private readonly schema: Schema) {}

  transform(value: unknown): z.output<Schema> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new ValidationFailedException([{ field: BODY_FIELD, message: NOT_AN_OBJECT }]);
    }

    const result = this.schema.safeParse(value);
    if (result.success) return result.data;

    const errors: FieldError[] = [];
    const seen = new Set<string>();
    for (const issue of result.error.issues) {
      const field = issue.path.length > 0 ? issue.path.join(".") : BODY_FIELD;
      if (seen.has(field)) continue;
      seen.add(field);
      errors.push({ field, message: issue.message });
    }
    throw new ValidationFailedException(errors);
  }
}
