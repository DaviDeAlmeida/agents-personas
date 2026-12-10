import { expect, type Page, test } from "@playwright/test";

const CONFIRM_API = "**/api/v1/auth/confirm-account";
const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const SESSION = { sessionToken: "new-session-token", user: USER };
const INVALID_LINK = { statusCode: 400, message: "Invalid or expired link" };
const INVALID_HEADING = "This link is invalid or has expired.";

interface MockResponse {
  status: number;
  body: unknown;
}

/**
 * Simulates POST /api/v1/auth/confirm-account, answering with each response in turn (the last one
 * repeats), and records the bodies it received.
 */
async function mockConfirm(page: Page, ...responses: MockResponse[]) {
  const requests: unknown[] = [];
  await page.route(CONFIRM_API, async (route) => {
    const response = responses[Math.min(requests.length, responses.length - 1)];
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status: response?.status ?? 500, json: response?.body ?? null });
  });
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ status: 200, json: USER }));
  return requests;
}

async function hasHorizontalScroll(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

test.describe("/auth/confirm-account", () => {
  test("confirms once, stores the session and replaces the link with /app (CA06)", async ({
    page,
  }) => {
    const requests = await mockConfirm(page, { status: 200, body: SESSION });
    // A page that stays open with a session (sign-up would send a signed-in person to /app).
    await page.goto("/foo");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

    await page.goto("/auth/confirm-account?token=abc");

    await expect(page).toHaveURL(/\/app\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
    expect(requests).toEqual([{ token: "abc" }]);
    expect(await page.evaluate(() => localStorage.getItem("sessionToken"))).toBe(
      "new-session-token",
    );

    // The confirmation link is not in the history: "back" skips it.
    await page.goBack();
    await expect(page).toHaveURL(/\/foo$/);
  });

  test("shows the confirming state while the API answers", async ({ page }) => {
    await page.route(CONFIRM_API, () => undefined);
    await page.goto("/auth/confirm-account?token=abc");

    await expect(page).toHaveTitle("Confirm your account · Agents Personas");
    await expect(
      page.getByRole("heading", { level: 1, name: "Confirming your account…" }),
    ).toBeVisible();
    await expect(page.getByRole("status")).toBeAttached();
  });

  test("shows the invalid link state when the API refuses the token (CA07)", async ({ page }) => {
    const requests = await mockConfirm(page, { status: 400, body: INVALID_LINK });
    await page.goto("/auth/confirm-account?token=used");

    await expect(page.getByRole("heading", { level: 1, name: INVALID_HEADING })).toBeFocused();
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/\/auth\/sign-up$/);
    expect(requests).toHaveLength(1);
  });

  test("shows the invalid link state without calling the API when there is no token (CA07)", async ({
    page,
  }) => {
    const requests = await mockConfirm(page, { status: 200, body: SESSION });
    await page.goto("/auth/confirm-account");

    await expect(page.getByRole("heading", { level: 1, name: INVALID_HEADING })).toBeVisible();
    await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
    expect(requests).toHaveLength(0);
  });

  test("shows Try again on a server error, which repeats the call (CA07)", async ({ page }) => {
    const requests = await mockConfirm(
      page,
      { status: 500, body: { statusCode: 500, message: "Internal server error" } },
      { status: 200, body: SESSION },
    );
    await page.goto("/auth/confirm-account?token=abc");

    await expect(
      page.getByRole("heading", { level: 1, name: "Something went wrong." }),
    ).toBeFocused();
    await expect(page.getByText("Please try again.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();

    await expect(page).toHaveURL(/\/app\/?$/);
    expect(requests).toEqual([{ token: "abc" }, { token: "abc" }]);
  });

  for (const width of [360, 768, 1280]) {
    test(`has no horizontal scroll at ${String(width)}px in any state (CA08)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });

      await page.route(CONFIRM_API, () => undefined);
      await page.goto("/auth/confirm-account?token=pending");
      await expect(page.getByRole("heading", { name: "Confirming your account…" })).toBeVisible();
      expect(await hasHorizontalScroll(page)).toBe(false);
      await page.unroute(CONFIRM_API);

      await page.goto("/auth/confirm-account");
      await expect(page.getByRole("heading", { name: INVALID_HEADING })).toBeVisible();
      expect(await hasHorizontalScroll(page)).toBe(false);

      await page.route(CONFIRM_API, (route) =>
        route.fulfill({ status: 500, json: { statusCode: 500 } }),
      );
      await page.goto("/auth/confirm-account?token=abc");
      await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
      expect(await hasHorizontalScroll(page)).toBe(false);
    });
  }
});
