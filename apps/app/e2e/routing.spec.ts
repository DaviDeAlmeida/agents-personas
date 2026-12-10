import { expect, test } from "@playwright/test";
import { mockSignedIn } from "./support/session";

// /app/* requires a session (006-sign-in): every test here runs signed in.
test.beforeEach(async ({ page }) => {
  await mockSignedIn(page);
});

test("/ redirects to /app and shows the Home page inside the app layout", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("banner")).toContainText("Agents Personas");
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1, name: "Home" }),
  ).toBeVisible();
});

test("the document is in English and titled Agents Personas", async ({ page }) => {
  await page.goto("/app");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Agents Personas");
});

test("an unknown route shows Page not found with a link back to the Home page", async ({
  page,
}) => {
  await page.goto("/foo");

  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();

  await page.getByRole("link", { name: "Go to home" }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
});

test("the Go to home link is reachable with the keyboard", async ({ page }) => {
  await page.goto("/foo");

  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await page.keyboard.press("Tab");

  await expect(page.getByRole("link", { name: "Go to home" })).toBeFocused();
});

for (const width of [360, 768, 1280]) {
  test(`/app has no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/app");

    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeInViewport();
    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflows).toBe(false);
  });
}

test("the app layout has a skip link to the main content", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();

  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  await expect(skipLink).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});
