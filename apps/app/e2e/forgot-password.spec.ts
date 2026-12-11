import { expect, type Page, test } from "@playwright/test";
import { mockSignedIn } from "./support/session";

const FORGOT_PASSWORD_API = "**/api/v1/auth/forgot-password";
const NEUTRAL_RESPONSE = {
  message: "If an account exists for this email, we sent a password reset link.",
};

/** Simulates POST /api/v1/auth/forgot-password and records the bodies it received. */
async function mockForgotPassword(page: Page, status = 202, body: unknown = NEUTRAL_RESPONSE) {
  const requests: unknown[] = [];
  await page.route(FORGOT_PASSWORD_API, async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status, json: body });
  });
  return requests;
}

test.describe("/auth/forgot-password", () => {
  test("is reached from Forgot password? on sign-in and shows Check your email after a 202 (CA06)", async ({
    page,
  }) => {
    const requests = await mockForgotPassword(page);
    await page.goto("/auth/sign-in");

    await page.getByRole("link", { name: "Forgot password?" }).click();

    await expect(page).toHaveURL(/\/auth\/forgot-password$/);
    await expect(page).toHaveTitle("Forgot password · Agents Personas");
    await expect(
      page.getByRole("heading", { level: 1, name: "Forgot your password?" }),
    ).toBeVisible();

    await page.getByLabel("Email").fill(" Ada@Example.com ");
    await page.getByRole("button", { name: "Send reset link" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeFocused();
    await expect(
      page.getByText(
        "If an account exists for ada@example.com, you'll receive a password reset link. The link expires in 1 hour.",
      ),
    ).toBeVisible();
    expect(requests).toEqual([{ email: "ada@example.com" }]);

    await page.getByRole("link", { name: "Back to sign in" }).click();
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
  });

  test("shows the field error and calls no API for an empty or invalid email (CA07)", async ({
    page,
  }) => {
    const requests = await mockForgotPassword(page);
    await page.goto("/auth/forgot-password");

    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText("Email is required.")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeFocused();

    await page.getByLabel("Email").fill("ada@");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();

    expect(requests).toHaveLength(0);
  });

  test("keeps the email and shows an alert when the API fails (FA05)", async ({ page }) => {
    await mockForgotPassword(page, 500, { statusCode: 500, message: "Internal server error" });
    await page.goto("/auth/forgot-password");

    await page.getByLabel("Email").fill("ada@example.com");
    await page.getByRole("button", { name: "Send reset link" }).click();

    await expect(page.getByRole("alert")).toHaveText("Something went wrong. Please try again.");
    await expect(page.getByLabel("Email")).toHaveValue("ada@example.com");
  });

  test("with a valid session goes to /app (CA07, FA06)", async ({ page }) => {
    await mockSignedIn(page);

    await page.goto("/auth/forgot-password");

    await expect(page).toHaveURL(/\/app\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
  });

  test("can be filled and sent with the keyboard only (CA08)", async ({ page }) => {
    const requests = await mockForgotPassword(page);
    await page.goto("/auth/forgot-password");
    await expect(
      page.getByRole("heading", { level: 1, name: "Forgot your password?" }),
    ).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Email")).toBeFocused();
    await page.keyboard.type("ada@example.com");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Send reset link" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Back to sign in" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");

    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeFocused();
    expect(requests).toHaveLength(1);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Back to sign in" })).toBeFocused();
  });

  for (const width of [360, 768, 1280]) {
    test(`has no horizontal scroll at ${String(width)}px (CA08)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/auth/forgot-password");

      await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflows).toBe(false);
    });
  }
});
