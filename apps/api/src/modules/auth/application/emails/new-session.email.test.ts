import { describeDevice, formatUtcDateTime, newSessionEmail } from "./new-session.email.js";

describe("describeDevice", () => {
  it.each([
    [
      "Chrome on Windows",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    ],
    [
      "Edge on Windows",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    ],
    [
      "Safari on macOS",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
    ],
    [
      "Firefox on Linux",
      "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
    ],
    [
      "Safari on iOS",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
    ],
    [
      "Chrome on Android",
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    ],
    [
      "Opera on Windows",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0",
    ],
    ["Unknown device", "curl/8.7.1"],
    ["Unknown device", ""],
    ["Unknown device", undefined],
  ])("describes %s", (expected, userAgent) => {
    expect(describeDevice(userAgent)).toBe(expected);
  });
});

describe("formatUtcDateTime", () => {
  it("writes the date and time in UTC, 24-hour", () => {
    expect(formatUtcDateTime(new Date("2026-12-09T14:32:59.000Z"))).toBe(
      "December 9, 2026 at 14:32 UTC",
    );
    expect(formatUtcDateTime(new Date("2026-01-01T00:05:00.000Z"))).toBe(
      "January 1, 2026 at 00:05 UTC",
    );
  });
});

describe("newSessionEmail", () => {
  it("greets by first name, gives the time and device, and has no links", () => {
    const message = newSessionEmail({
      to: "ada@example.com",
      firstName: "Ada",
      signedInAt: new Date("2026-12-09T14:32:00.000Z"),
      userAgent: undefined,
    });

    expect(message.to).toBe("ada@example.com");
    expect(message.template).toBe("new-session");
    expect(message.subject).toBe("New sign-in to your Agents Personas account");
    expect(message.text).toContain("Hi Ada,");
    expect(message.text).toContain("December 9, 2026 at 14:32 UTC");
    expect(message.text).toContain("Unknown device");
    expect(message.text).toContain("Any other sessions were signed out.");
    expect(message.text).toContain(
      "If this wasn't you, reset your password from the sign-in page.",
    );
    expect(message.html).not.toContain("<a ");
  });
});
