import { expect, type Page, test } from "@playwright/test";
import { mockSignedIn } from "./support/session";

const RESEND_API = "**/api/v1/auth/resend-confirmation";
const NEUTRAL_RESPONSE = {
  message: "If your account still needs confirmation, we sent a new link.",
};
const HEADING = "Resend confirmation email";

/** Simulates POST /api/v1/auth/resend-confirmation and records the bodies it received. */
async function mockResend(page: Page, status = 202, body: unknown = NEUTRAL_RESPONSE) {
  const requests: unknown[] = [];
  await page.route(RESEND_API, async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status, json: body });
  });
  return requests;
}

test.describe("/auth/resend-confirmation", () => {
  test("shows the form in the public layout", async ({ page }) => {
    await page.goto("/auth/resend-confirmation");

    await expect(page).toHaveTitle("Resend confirmation · Agents Personas");
    await expect(page.getByRole("heading", { level: 1, name: HEADING })).toBeVisible();
    await expect(
      page.getByText(
        "Enter the email you signed up with and we'll send you a new confirmation link.",
      ),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("autocomplete", "email");
  });

  test("shows the field errors without calling the API (CA05)", async ({ page }) => {
    const requests = await mockResend(page);
    await page.goto("/auth/resend-confirmation");

    await page.getByRole("button", { name: "Send new link" }).click();
    await expect(page.getByText("Email is required.")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeFocused();

    await page.getByLabel("Email").fill("not-an-email");
    await page.getByRole("button", { name: "Send new link" }).click();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();

    expect(requests).toHaveLength(0);
  });

  test("shows Check your email with the email after a 202 (CA05)", async ({ page }) => {
    const requests = await mockResend(page);
    await page.goto("/auth/resend-confirmation");

    await page.getByLabel("Email").fill("Ada@Example.com");
    await page.getByRole("button", { name: "Send new link" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeFocused();
    await expect(
      page.getByText(
        "If ada@example.com still needs confirmation, you'll receive a new link. The link expires in 24 hours.",
      ),
    ).toBeVisible();
    expect(requests).toEqual([{ email: "ada@example.com" }]);

    await page.getByRole("link", { name: "Back to sign in" }).click();
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
  });

  test("keeps the email and shows an alert when the API fails (FA05)", async ({ page }) => {
    await mockResend(page, 500, { statusCode: 500, message: "Internal server error" });
    await page.goto("/auth/resend-confirmation");

    await page.getByLabel("Email").fill("ada@example.com");
    await page.getByRole("button", { name: "Send new link" }).click();

    await expect(page.getByRole("alert")).toHaveText("Something went wrong. Please try again.");
    await expect(page.getByLabel("Email")).toHaveValue("ada@example.com");
  });

  test("is reached from the invalid link state of /auth/confirm-account (CA06)", async ({
    page,
  }) => {
    await page.goto("/auth/confirm-account");

    await page.getByRole("link", { name: "Request a new link" }).click();

    await expect(page).toHaveURL(/\/auth\/resend-confirmation$/);
    await expect(page.getByRole("heading", { level: 1, name: HEADING })).toBeVisible();
  });

  test("gets the email typed on /auth/sign-in, without it in the URL (CA07)", async ({ page }) => {
    await page.route("**/api/v1/auth/sign-in", (route) =>
      route.fulfill({ status: 403, json: { statusCode: 403, message: "Email not confirmed" } }),
    );
    await page.goto("/auth/sign-in");
    await page.getByLabel("Email").fill("ada@example.com");
    await page.getByLabel("Password").fill("Analytical1!");
    await page.getByRole("button", { name: "Sign in" }).click();

    await page.getByRole("alert").getByRole("link", { name: "Resend confirmation email" }).click();

    await expect(page.getByRole("heading", { level: 1, name: HEADING })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue("ada@example.com");
    expect(page.url()).toMatch(/\/auth\/resend-confirmation$/);
    expect(page.url()).not.toContain("ada");
  });

  test("goes to /app with a valid session (CA07, FA06)", async ({ page }) => {
    await mockSignedIn(page);

    await page.goto("/auth/resend-confirmation");

    await expect(page).toHaveURL(/\/app$/);
  });

  test("can be filled and sent with the keyboard only (CA08)", async ({ page }) => {
    const requests = await mockResend(page);
    await page.goto("/auth/resend-confirmation");
    await expect(page.getByRole("heading", { level: 1, name: HEADING })).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Email")).toBeFocused();
    await page.keyboard.type("ada@example.com");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Send new link" })).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    expect(requests).toHaveLength(1);
  });

  for (const width of [360, 768, 1280]) {
    test(`has no horizontal scroll at ${String(width)}px (CA08)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/auth/resend-confirmation");

      await expect(page.getByRole("button", { name: "Send new link" })).toBeVisible();
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflows).toBe(false);
    });
  }
});
