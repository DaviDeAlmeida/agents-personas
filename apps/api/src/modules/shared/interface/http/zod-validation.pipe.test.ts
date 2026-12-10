import { z } from "zod";
import { ValidationFailedException } from "./validation-failed.exception.js";
import { ZodValidationPipe } from "./zod-validation.pipe.js";

const schema = z.object({
  name: z.string({ error: "Name is required." }).trim().min(1, { error: "Name is required." }),
  age: z
    .number({ error: "Age must be a number." })
    .min(18, { error: "Must be 18 or older." })
    .max(120, { error: "Too old." }),
});

function validationErrorOf(run: () => unknown): ValidationFailedException {
  try {
    run();
  } catch (error) {
    if (error instanceof ValidationFailedException) return error;
    throw error;
  }
  throw new Error("Expected a ValidationFailedException.");
}

describe("ZodValidationPipe (RN10)", () => {
  const pipe = new ZodValidationPipe(schema);

  it("returns the parsed (transformed) value of a valid body", () => {
    expect(pipe.transform({ name: "  Ada ", age: 36, extra: true })).toEqual({
      name: "Ada",
      age: 36,
    });
  });

  it("answers 400 with one error per invalid field, in the order of the schema", () => {
    const error = validationErrorOf(() => pipe.transform({ age: 10 }));

    expect(error.getStatus()).toBe(400);
    expect(error.getResponse()).toEqual({
      statusCode: 400,
      message: "Validation failed",
      errors: [
        { field: "name", message: "Name is required." },
        { field: "age", message: "Must be 18 or older." },
      ],
    });
  });

  it("keeps only the first error of a field", () => {
    const error = validationErrorOf(() => pipe.transform({ name: "Ada", age: "x" }));

    expect(error.getResponse()).toMatchObject({
      errors: [{ field: "age", message: "Age must be a number." }],
    });
  });

  it.each([null, "text", [1, 2]])("rejects a body that is not an object (%j)", (body) => {
    const error = validationErrorOf(() => pipe.transform(body));

    expect(error.getResponse()).toEqual({
      statusCode: 400,
      message: "Validation failed",
      errors: [{ field: "body", message: "Request body must be a JSON object." }],
    });
  });
});
