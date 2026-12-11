import { passwordChangedEmail } from "./password-changed.email.js";

describe("passwordChangedEmail", () => {
  const changedAt = new Date("2026-12-09T14:32:59.000Z");

  it("greets by first name, gives the time in UTC, tells the sessions ended and has no links", () => {
    const message = passwordChangedEmail({ to: "ada@example.com", firstName: "Ada", changedAt });

    expect(message.to).toBe("ada@example.com");
    expect(message.subject).toBe("Your Agents Personas password was changed");
    expect(message.template).toBe("password-changed");
    expect(message.text).toContain("Hi Ada,");
    expect(message.text).toContain("December 9, 2026 at 14:32 UTC");
    expect(message.text).toContain("All your sessions were signed out.");
    expect(message.text).toContain(
      "If you didn't make this change, reset your password again from the sign-in page right away.",
    );
    expect(message.html).not.toContain("href=");
    expect(message.text).not.toContain("http");
  });

  it("escapes the first name in the HTML", () => {
    const message = passwordChangedEmail({
      to: "x@example.com",
      firstName: "<b>Ada</b>",
      changedAt,
    });

    expect(message.html).not.toContain("<b>Ada</b>");
    expect(message.html).toContain("&lt;b&gt;Ada&lt;/b&gt;");
  });
});
