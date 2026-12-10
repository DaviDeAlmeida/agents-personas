import { describe, expect, it } from "vitest";
import { z } from "zod";
import { currentPasswordField, emailField, nameField, newPasswordField } from "./auth-fields";

function messagesOf(schema: z.ZodType, value: unknown): string[] {
  const result = schema.safeParse(value);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("auth form fields", () => {
  describe("nameField (RN01)", () => {
    const firstName = nameField("First name");

    it("trims the value", () => {
      expect(firstName.parse("  Ada ")).toBe("Ada");
    });

    it.each(["", "   "])("requires a value (%j)", (value) => {
      expect(messagesOf(firstName, value)).toEqual(["First name is required."]);
    });

    it("accepts 100 characters and rejects 101", () => {
      expect(messagesOf(firstName, "a".repeat(100))).toEqual([]);
      expect(messagesOf(firstName, "a".repeat(101))).toEqual(["Must be 100 characters or fewer."]);
    });
  });

  describe("emailField (RN02)", () => {
    const email = emailField();

    it("trims and lowercases", () => {
      expect(email.parse(" Ada@Example.com ")).toBe("ada@example.com");
    });

    it("requires a value", () => {
      expect(messagesOf(email, "  ")).toEqual(["Email is required."]);
    });

    it.each(["ada", "ada@", "ada@example"])("rejects %j", (value) => {
      expect(messagesOf(email, value)).toEqual(["Enter a valid email address."]);
    });

    it("rejects more than 254 characters", () => {
      expect(messagesOf(email, `a${"a".repeat(64)}@${"b".repeat(185)}.com`)).toEqual([
        "Must be 254 characters or fewer.",
      ]);
    });
  });

  describe("newPasswordField (RN04)", () => {
    const password = newPasswordField();

    it("keeps the password as typed", () => {
      expect(password.parse(" Abcdef1! ")).toBe(" Abcdef1! ");
    });

    it("reports one policy message at a time", () => {
      expect(messagesOf(password, "")).toEqual(["Password must be at least 8 characters."]);
      expect(messagesOf(password, "abcdefgh")).toEqual([
        "Password must include an uppercase letter, a number and a symbol.",
      ]);
    });
  });

  describe("currentPasswordField (006-sign-in, RN01)", () => {
    const password = currentPasswordField();

    it("keeps the password as typed and accepts a weak one", () => {
      expect(password.parse(" a ")).toBe(" a ");
    });

    it("requires a value", () => {
      expect(messagesOf(password, "")).toEqual(["Password is required."]);
    });

    it("rejects more than 72 bytes", () => {
      expect(messagesOf(password, "é".repeat(37))).toEqual(["Password must be 72 bytes or fewer."]);
      expect(messagesOf(password, "é".repeat(36))).toEqual([]);
    });
  });
});
