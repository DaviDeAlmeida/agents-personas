import { escapeHtml, renderEmailLayout } from "./email-layout.js";

describe("renderEmailLayout", () => {
  it("escapes interpolated values in the HTML and keeps them readable in the plain text", () => {
    const email = renderEmailLayout({
      heading: "Welcome, <script>alert(1)</script>",
      paragraphs: ["Confirm your account to get started."],
    });

    expect(email.html).toContain("Welcome, &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(email.html).not.toContain("<script>");
    expect(email.text).toContain("Welcome, <script>alert(1)</script>");
    expect(email.text).toContain("Confirm your account to get started.");
  });

  it("renders the action as a link in the HTML and as label plus URL in the plain text", () => {
    const email = renderEmailLayout({
      heading: "Confirm your account",
      paragraphs: ["Click the button below."],
      action: { label: "Confirm account", url: 'https://app.test/confirm?token=a"b&c=1' },
    });

    expect(email.html).toContain('href="https://app.test/confirm?token=a&quot;b&amp;c=1"');
    expect(email.html).toContain(">Confirm account</a>");
    expect(email.text).toContain('Confirm account: https://app.test/confirm?token=a"b&c=1');
  });

  it("produces a complete English HTML document limited to 600px", () => {
    const email = renderEmailLayout({ heading: "Hello", paragraphs: ["Body"] });

    expect(email.html).toMatch(/^<!DOCTYPE html>/);
    expect(email.html).toContain('<html lang="en">');
    expect(email.html).toContain("max-width:600px");
    expect(email.html).toContain("<title>Hello</title>");
  });

  it("includes the optional footer in both versions", () => {
    const email = renderEmailLayout({
      heading: "Hello",
      paragraphs: ["Body"],
      footer: "If you did not request this, ignore this email.",
    });

    expect(email.html).toContain("If you did not request this, ignore this email.");
    expect(email.text).toContain("If you did not request this, ignore this email.");
  });
});

describe("escapeHtml", () => {
  it("escapes the five HTML special characters", () => {
    expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;",
    );
  });
});
