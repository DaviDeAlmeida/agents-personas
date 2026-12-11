import { expect, type Page, test } from "@playwright/test";
import { mockSignedIn } from "./support/session";

const SIGN_OUT_API = "**/api/v1/auth/sign-out";

/** Simulates POST /api/v1/auth/sign-out with 204 and records the Authorization headers sent. */
async function mockSignOut(page: Page) {
  const authorizations: (string | undefined)[] = [];
  await page.route(SIGN_OUT_API, async (route) => {
    authorizations.push(route.request().headers().authorization);
    await route.fulfill({ status: 204 });
  });
  return authorizations;
}

const sessionToken = (page: Page) => page.evaluate(() => localStorage.getItem("sessionToken"));
const signOutButton = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: "Sign out" });

test.describe("Sign out", () => {
  test.beforeEach(async ({ page }) => {
    await mockSignedIn(page);
  });

  test("revokes the session, removes the token and goes to /auth/sign-in (CA04)", async ({
    page,
  }) => {
    const authorizations = await mockSignOut(page);
    await page.goto("/app");

    await signOutButton(page).click();

    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    expect(await sessionToken(page)).toBeNull();
    expect(authorizations).toEqual(["Bearer valid-session-token"]);
  });

  test("going back to /app after signing out leads to /auth/sign-in (CA06)", async ({ page }) => {
    await mockSignOut(page);
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
    // A previous /app entry in the same document, so "back" returns to the private area.
    await page.evaluate(() => {
      window.history.pushState(window.history.state, "", "/app");
    });

    await signOutButton(page).click();
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    await page.goBack();

    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toHaveCount(0);
  });

  test("the Sign out button works with the keyboard (CA08)", async ({ page }) => {
    await mockSignOut(page);
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();

    await page.keyboard.press("Tab"); // Skip to content
    await page.keyboard.press("Tab");
    await expect(signOutButton(page)).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/auth\/sign-in$/);
  });

  for (const width of [360, 768, 1280]) {
    test(`the Sign out button is visible without horizontal scroll at ${width}px (CA08)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/app");

      await expect(signOutButton(page)).toBeInViewport();
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflows).toBe(false);
    });
  }
});
