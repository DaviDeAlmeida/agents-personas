import { BadRequestException } from "@nestjs/common";

/** One invalid field of a request body: the field name and an en-US message for people. */
export interface FieldError {
  field: string;
  message: string;
}

/** Body of every validation error (004-sign-up, RN10). */
export interface ValidationFailedBody {
  statusCode: 400;
  message: "Validation failed";
  errors: FieldError[];
}

/**
 * 400 in the standard validation format:
 * `{ "statusCode": 400, "message": "Validation failed", "errors": [{ "field", "message" }] }`.
 * Thrown by ZodValidationPipe; throw it directly for checks that need more than the schema.
 */
export class ValidationFailedException extends BadRequestException {
  constructor(errors: FieldError[]) {
    const body: ValidationFailedBody = { statusCode: 400, message: "Validation failed", errors };
    super(body);
  }
}
