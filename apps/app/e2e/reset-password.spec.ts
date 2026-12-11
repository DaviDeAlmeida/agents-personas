import { expect, type Page, test } from "@playwright/test";
import { mockSignedIn } from "./support/session";

const RESET_PASSWORD_API = "**/api/v1/auth/reset-password";
const RESET_RESPONSE = { message: "Your password has been reset." };
const INVALID_LINK = { statusCode: 400, message: "Invalid or expired link" };
const PASSWORD = "Engine#2026";
const SUCCESS_MESSAGE = "Your password has been reset. Sign in with your new password.";
const INVALID_HEADING = "This link is invalid or has expired.";

/** Simulates POST /api/v1/auth/reset-password and records the bodies it received. */
async function mockResetPassword(page: Page, status = 200, body: unknown = RESET_RESPONSE) {
  const requests: unknown[] = [];
  await page.route(RESET_PASSWORD_API, async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status, json: body });
  });
  return requests;
}

async function fillPasswords(page: Page, password: string, confirmation: string) {
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Confirm new password").fill(confirmation);
}

test.describe("/auth/reset-password", () => {
  test("resets, removes the session and shows the message on sign-in (CA06, FA07)", async ({
    page,
  }) => {
    await mockSignedIn(page);
    const requests = await mockResetPassword(page);
    await page.goto("/auth/reset-password?token=abc");

    await expect(page).toHaveTitle("Reset password · Agents Personas");
    await expect(
      page.getByRole("heading", { level: 1, name: "Reset your password" }),
    ).toBeVisible();

    await fillPasswords(page, PASSWORD, PASSWORD);
    await page.getByRole("button", { name: "Reset password" }).click();

    await expect(page).toHaveURL(/\/auth\/sign-in\?reset=success$/);
    await expect(page.getByRole("status")).toHaveText(SUCCESS_MESSAGE);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("sessionToken"))).toBeNull();
    expect(requests).toEqual([
      { token: "abc", password: PASSWORD, passwordConfirmation: PASSWORD },
    ]);
  });

  test("shows Passwords don't match and calls no API (CA07)", async ({ page }) => {
    const requests = await mockResetPassword(page);
    await page.goto("/auth/reset-password?token=abc");

    await fillPasswords(page, PASSWORD, `${PASSWORD}x`);
    await page.getByRole("button", { name: "Reset password" }).click();

    await expect(page.getByText("Passwords don't match.")).toBeVisible();
    await expect(page.getByLabel("Confirm new password")).toBeFocused();
    expect(requests).toHaveLength(0);
  });

  test("shows the invalid link state when the URL has no token (CA07, FA01)", async ({ page }) => {
    await page.goto("/auth/reset-password");

    await expect(page.getByRole("heading", { level: 1, name: INVALID_HEADING })).toBeVisible();
    await expect(page.getByLabel("New password", { exact: true })).toHaveCount(0);

    await page.getByRole("link", { name: "Request a new link" }).click();
    await expect(page).toHaveURL(/\/auth\/forgot-password$/);
  });

  test("shows the invalid link state when the API refuses the token (CA07, FA02)", async ({
    page,
  }) => {
    await mockResetPassword(page, 400, INVALID_LINK);
    await page.goto("/auth/reset-password?token=abc");

    await fillPasswords(page, PASSWORD, PASSWORD);
    await page.getByRole("button", { name: "Reset password" }).click();

    await expect(page.getByRole("heading", { level: 1, name: INVALID_HEADING })).toBeFocused();
    await expect(page.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/auth/forgot-password",
    );
  });

  test("keeps the fields and shows an alert when the API fails (FA06)", async ({ page }) => {
    await mockResetPassword(page, 500, { statusCode: 500, message: "Internal server error" });
    await page.goto("/auth/reset-password?token=abc");

    await fillPasswords(page, PASSWORD, PASSWORD);
    await page.getByRole("button", { name: "Reset password" }).click();

    await expect(page.getByRole("alert")).toHaveText("Something went wrong. Please try again.");
    await expect(page.getByLabel("New password", { exact: true })).toHaveValue(PASSWORD);
  });

  test("can be filled and sent with the keyboard only (CA08)", async ({ page }) => {
    const requests = await mockResetPassword(page);
    await page.goto("/auth/reset-password?token=abc");
    await expect(
      page.getByRole("heading", { level: 1, name: "Reset your password" }),
    ).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.getByLabel("New password", { exact: true })).toBeFocused();
    await page.keyboard.type(PASSWORD);
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Confirm new password")).toBeFocused();
    await page.keyboard.type(PASSWORD);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Reset password" })).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("status")).toHaveText(SUCCESS_MESSAGE);
    expect(requests).toHaveLength(1);
  });

  for (const width of [360, 768, 1280]) {
    test(`has no horizontal scroll at ${String(width)}px (CA08)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/auth/reset-password?token=abc");

      await expect(page.getByRole("button", { name: "Reset password" })).toBeVisible();
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflows).toBe(false);
    });
  }
});
