import { describe, expect, it } from "vitest";
import { ApiError } from "./api-client";
import { getValidationErrors } from "./validation-error";

describe("getValidationErrors (RN10)", () => {
  it("returns the field errors of a 400 in the standard format", () => {
    const error = new ApiError(400, {
      statusCode: 400,
      message: "Validation failed",
      errors: [
        { field: "email", message: "Enter a valid email address." },
        { field: "password", message: "Password must be at least 8 characters." },
      ],
    });

    expect(getValidationErrors(error)).toEqual([
      { field: "email", message: "Enter a valid email address." },
      { field: "password", message: "Password must be at least 8 characters." },
    ]);
  });

  it.each([
    ["a network error", new TypeError("Failed to fetch")],
    ["a 500", new ApiError(500, { statusCode: 500, message: "Internal server error" })],
    ["a 400 in another format", new ApiError(400, { statusCode: 400, message: "Bad Request" })],
    [
      "a 400 with malformed errors",
      new ApiError(400, { message: "Validation failed", errors: [1] }),
    ],
  ])("returns null for %s", (_, error) => {
    expect(getValidationErrors(error)).toBeNull();
  });
});
