import { PASSWORD_MESSAGES, passwordPolicyError } from "./password-policy.js";

describe("passwordPolicyError (RN04)", () => {
  it.each(["Abcdef1!", "Str0ng pass!", "Ação-Rápida9", `A1!${"a".repeat(69)}`])(
    "accepts %s",
    (password) => {
      expect(passwordPolicyError(password)).toBeNull();
    },
  );

  it.each(["", "Ab1!", "Abcde1!"])("asks for 8 characters for %j", (password) => {
    expect(passwordPolicyError(password)).toBe("Password must be at least 8 characters.");
  });

  it("counts characters, not bytes, for the minimum", () => {
    // 7 characters, 12 bytes.
    expect(passwordPolicyError("Áéíóú1!")).toBe(PASSWORD_MESSAGES.tooShort);
  });

  it("rejects more than 72 bytes in UTF-8, even with fewer characters", () => {
    expect(passwordPolicyError(`A1!${"a".repeat(70)}`)).toBe("Password must be 72 bytes or fewer.");
    // 38 characters, 74 bytes.
    expect(passwordPolicyError(`A!${"é".repeat(36)}`)).toBe(PASSWORD_MESSAGES.tooLong);
  });

  it.each([
    ["no uppercase letter", "abcdef1!"],
    ["no number", "Abcdefg!"],
    ["no symbol", "Abcdefg1"],
  ])("asks for an uppercase letter, a number and a symbol when there is %s", (_, password) => {
    expect(passwordPolicyError(password)).toBe(
      "Password must include an uppercase letter, a number and a symbol.",
    );
  });

  it("does not trim the password: a space counts as a symbol", () => {
    expect(passwordPolicyError("Abcdef1 ")).toBeNull();
  });
});
