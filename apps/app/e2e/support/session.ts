import type { Page } from "@playwright/test";

export const SIGNED_IN_USER = {
  id: "user-1",
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
};

/**
 * Simulates a valid session: stores a session token before the page loads and answers
 * GET /api/v1/auth/me with the account. Call it before `page.goto` of a /app/* page.
 */
export async function mockSignedIn(page: Page, user = SIGNED_IN_USER): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("sessionToken", "valid-session-token");
  });
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ status: 200, json: user }));
}
