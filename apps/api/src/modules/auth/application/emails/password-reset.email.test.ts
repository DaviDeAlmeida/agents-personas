import { passwordResetEmail } from "./password-reset.email.js";

describe("passwordResetEmail", () => {
  const resetUrl = "http://localhost:5173/auth/reset-password?token=abc_123-XYZ";

  it("greets by first name and links to the reset page with a 1 hour validity", () => {
    const message = passwordResetEmail({ to: "ada@example.com", firstName: "Ada", resetUrl });

    expect(message.to).toBe("ada@example.com");
    expect(message.subject).toBe("Reset your Agents Personas password");
    expect(message.template).toBe("password-reset");
    expect(message.text).toContain("Hi Ada,");
    expect(message.text).toContain("Reset password");
    expect(message.text).toContain(resetUrl);
    expect(message.text).toContain("This link expires in 1 hour.");
    expect(message.text).toContain(
      "If you didn't request this, you can ignore this email. Your password won't change.",
    );
    expect(message.html).toContain(">Reset password<");
    expect(message.html).toContain(`href="${resetUrl}"`);
  });

  it("escapes the first name in the HTML", () => {
    const message = passwordResetEmail({ to: "x@example.com", firstName: "<b>Ada</b>", resetUrl });

    expect(message.html).not.toContain("<b>Ada</b>");
    expect(message.html).toContain("&lt;b&gt;Ada&lt;/b&gt;");
  });
});
