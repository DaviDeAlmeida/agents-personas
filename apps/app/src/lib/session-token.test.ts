import { beforeEach, describe, expect, it } from "vitest";
import { clearSessionToken, getSessionToken, setSessionToken } from "./session-token";

describe("session token storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns null when there is no token", () => {
    expect(getSessionToken()).toBeNull();
  });

  it("stores the token in localStorage under sessionToken", () => {
    setSessionToken("abc123");

    expect(localStorage.getItem("sessionToken")).toBe("abc123");
    expect(getSessionToken()).toBe("abc123");
  });

  it("removes the token", () => {
    setSessionToken("abc123");

    clearSessionToken();

    expect(localStorage.getItem("sessionToken")).toBeNull();
    expect(getSessionToken()).toBeNull();
  });
});
