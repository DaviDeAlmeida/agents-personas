import { describe, expect, it } from "vitest";
import { PASSWORD_HINT, PASSWORD_MESSAGES, passwordPolicyError } from "./password-policy";

describe("passwordPolicyError (RN04)", () => {
  it.each(["Abcdef1!", "Str0ng pass!", "Ação-Rápida9", `A1!${"a".repeat(69)}`])(
    "accepts %s",
    (password) => {
      expect(passwordPolicyError(password)).toBeNull();
    },
  );

  it.each(["", "Ab1!", "Abcde1!", "Áéíóú1!"])("asks for 8 characters for %j", (password) => {
    expect(passwordPolicyError(password)).toBe("Password must be at least 8 characters.");
  });

  it("rejects more than 72 bytes in UTF-8, even with fewer characters", () => {
    expect(passwordPolicyError(`A1!${"a".repeat(70)}`)).toBe("Password must be 72 bytes or fewer.");
    // 38 characters, 74 bytes.
    expect(passwordPolicyError(`A!${"é".repeat(36)}`)).toBe(PASSWORD_MESSAGES.tooLong);
  });

  it.each(["abcdef1!", "Abcdefg!", "Abcdefg1"])("rejects %s for missing a character type", (pw) => {
    expect(passwordPolicyError(pw)).toBe(
      "Password must include an uppercase letter, a number and a symbol.",
    );
  });

  it("describes the policy for the help text", () => {
    expect(PASSWORD_HINT).toBe(
      "At least 8 characters, with an uppercase letter, a number and a symbol.",
    );
  });
});
