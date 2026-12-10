import { userTokenRejection } from "./user-token.js";

const NOW = new Date("2026-12-10T12:00:00.000Z");
const LATER = new Date("2026-12-11T12:00:00.000Z");
const EARLIER = new Date("2026-12-09T12:00:00.000Z");

describe("userTokenRejection", () => {
  it("accepts an unused token of the purpose that has not expired", () => {
    const token = { purpose: "email_confirmation" as const, usedAt: null, expiresAt: LATER };

    expect(userTokenRejection(token, "email_confirmation", NOW)).toBeNull();
  });

  it("rejects a missing token as unknown", () => {
    expect(userTokenRejection(null, "email_confirmation", NOW)).toBe("unknown");
  });

  it("rejects a token of another purpose as unknown", () => {
    const token = { purpose: "password_reset" as const, usedAt: null, expiresAt: LATER };

    expect(userTokenRejection(token, "email_confirmation", NOW)).toBe("unknown");
  });

  it("rejects a used token as used, even if it also expired", () => {
    const token = { purpose: "email_confirmation" as const, usedAt: EARLIER, expiresAt: EARLIER };

    expect(userTokenRejection(token, "email_confirmation", NOW)).toBe("used");
  });

  it("rejects a token whose expiry is now or in the past as expired", () => {
    const expired = { purpose: "email_confirmation" as const, usedAt: null, expiresAt: EARLIER };
    const expiringNow = { purpose: "email_confirmation" as const, usedAt: null, expiresAt: NOW };

    expect(userTokenRejection(expired, "email_confirmation", NOW)).toBe("expired");
    expect(userTokenRejection(expiringNow, "email_confirmation", NOW)).toBe("expired");
  });
});
