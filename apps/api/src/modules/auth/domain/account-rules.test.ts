import { z } from "zod";
import {
  EMAIL_PATTERN,
  emailError,
  nameError,
  normalizeEmail,
  normalizeName,
} from "./account-rules.js";

describe("account rules", () => {
  it.each([
    "ada@example.com",
    "ada.lovelace+tag@mail.example.co",
    "o'neil_1@example.io",
    "ada@example",
    ".ada@example.com",
    "ada..lovelace@example.com",
    "ada.@example.com",
    "ada@-example.com",
    "ada@example.c",
    "ada lovelace@example.com",
    "ada@exa_mple.com",
  ])("agrees with Zod's email pattern, used by the APP, on %j", (email) => {
    expect(EMAIL_PATTERN.test(email)).toBe(z.regexes.email.test(email));
  });

  describe("names (RN01)", () => {
    it("trims the ends", () => {
      expect(normalizeName("  Ada  ")).toBe("Ada");
    });

    it.each(["", "   "])("requires a value (%j)", (value) => {
      expect(nameError("First name", normalizeName(value))).toBe("First name is required.");
      expect(nameError("Last name", normalizeName(value))).toBe("Last name is required.");
    });

    it("accepts 100 characters and rejects 101", () => {
      expect(nameError("First name", "a".repeat(100))).toBeNull();
      expect(nameError("First name", "a".repeat(101))).toBe("Must be 100 characters or fewer.");
    });

    it("counts characters, not UTF-16 units", () => {
      expect(nameError("First name", "😀".repeat(100))).toBeNull();
    });
  });

  describe("email (RN02)", () => {
    it("trims and lowercases", () => {
      expect(normalizeEmail("  Ada@Example.com ")).toBe("ada@example.com");
    });

    it("requires a value", () => {
      expect(emailError(normalizeEmail("   "))).toBe("Email is required.");
    });

    it.each(["ada", "ada@", "@example.com", "ada@example", "ada example@example.com"])(
      "rejects the invalid format %j",
      (value) => {
        expect(emailError(normalizeEmail(value))).toBe("Enter a valid email address.");
      },
    );

    it("accepts a valid address", () => {
      expect(emailError("ada@example.com")).toBeNull();
    });

    it("rejects more than 254 characters", () => {
      const email = `${"a".repeat(64)}@${"b".repeat(185)}.com`;
      expect(email).toHaveLength(254);
      expect(emailError(email)).toBeNull();
      expect(emailError(`a${email}`)).toBe("Must be 254 characters or fewer.");
    });
  });
});
