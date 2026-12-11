import { expect, type Page, test } from "@playwright/test";
import { mockSignedIn, SIGNED_IN_USER } from "./support/session";

const SIGN_IN_API = "**/api/v1/auth/sign-in";
const ME_API = "**/api/v1/auth/me";
const SESSION = { sessionToken: "new-session-token", user: SIGNED_IN_USER };
const CONFIRM_NOTICE =
  "Confirm your email before signing in. Check your inbox for the confirmation link.";

/** Simulates POST /api/v1/auth/sign-in with one answer and records the bodies it received. */
async function mockSignIn(page: Page, status: number, body: unknown) {
  const requests: unknown[] = [];
  await page.route(SIGN_IN_API, async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status, json: body });
  });
  return requests;
}

async function fillAndSubmit(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const sessionToken = (page: Page) => page.evaluate(() => localStorage.getItem("sessionToken"));

test.describe("/auth/sign-in", () => {
  test("signs in, stores the token and goes to /app (CA06)", async ({ page }) => {
    const requests = await mockSignIn(page, 200, SESSION);
    await page.route(ME_API, (route) => route.fulfill({ status: 200, json: SIGNED_IN_USER }));
    await page.goto("/auth/sign-in");
    await expect(page).toHaveTitle("Sign in · Agents Personas");

    await fillAndSubmit(page, " Ada@Example.com ", "Analytical1!");

    await expect(page).toHaveURL(/\/app\/?$/);
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
    expect(await sessionToken(page)).toBe("new-session-token");
    expect(requests).toEqual([{ email: "ada@example.com", password: "Analytical1!" }]);
  });

  test("shows Invalid email or password on 401 and clears the password (CA06)", async ({
    page,
  }) => {
    await mockSignIn(page, 401, { statusCode: 401, message: "Invalid email or password" });
    await page.goto("/auth/sign-in");

    await fillAndSubmit(page, "ada@example.com", "wrong-password");

    await expect(page.getByRole("alert")).toHaveText("Invalid email or password.");
    await expect(page.getByLabel("Email")).toHaveValue("ada@example.com");
    await expect(page.getByLabel("Password")).toHaveValue("");
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
  });

  test("shows the confirmation notice on 403 (CA06)", async ({ page }) => {
    await mockSignIn(page, 403, { statusCode: 403, message: "Email not confirmed" });
    await page.goto("/auth/sign-in");

    await fillAndSubmit(page, "ada@example.com", "Analytical1!");

    await expect(page.getByRole("alert")).toContainText(CONFIRM_NOTICE);
  });

  test("shows the general error on a server error, keeping the email (FA09)", async ({ page }) => {
    await mockSignIn(page, 500, { statusCode: 500, message: "Internal server error" });
    await page.goto("/auth/sign-in");

    await fillAndSubmit(page, "ada@example.com", "Analytical1!");

    await expect(page.getByRole("alert")).toHaveText("Something went wrong. Please try again.");
    await expect(page.getByLabel("Email")).toHaveValue("ada@example.com");
  });

  test("links sign-in and sign-up both ways (CA08)", async ({ page }) => {
    await page.goto("/auth/sign-in");

    await page.getByRole("link", { name: "Create one" }).click();
    await expect(page).toHaveURL(/\/auth\/sign-up$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Create your account" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  });

  test("works with the keyboard only (CA08)", async ({ page }) => {
    const requests = await mockSignIn(page, 401, {
      statusCode: 401,
      message: "Invalid email or password",
    });
    await page.goto("/auth/sign-in");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Email")).toBeFocused();
    await page.keyboard.type("ada@example.com");
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Password")).toBeFocused();
    await page.keyboard.type("wrong-password");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Forgot password?" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("alert")).toBeFocused();
    expect(requests).toHaveLength(1);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Create one" })).toBeFocused();
  });

  for (const width of [360, 768, 1280]) {
    test(`has no horizontal scroll at ${String(width)}px (CA08)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/auth/sign-in");

      await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflows).toBe(false);
    });
  }
});

test.describe("session guards (CA07)", () => {
  test("/app without a session token goes to /auth/sign-in without calling the API", async ({
    page,
  }) => {
    const meRequests: string[] = [];
    await page.route(ME_API, async (route) => {
      meRequests.push(route.request().url());
      await route.fulfill({ status: 200, json: SIGNED_IN_USER });
    });

    await page.goto("/app");

    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Home" })).toHaveCount(0);
    expect(meRequests).toHaveLength(0);
  });

  test("/app with a token that /auth/me refuses goes to /auth/sign-in and removes the token", async ({
    page,
  }) => {
    await page.goto("/auth/sign-in");
    await page.evaluate(() => {
      localStorage.setItem("sessionToken", "revoked-token");
    });
    await page.route(ME_API, (route) =>
      route.fulfill({ status: 401, json: { statusCode: 401, message: "Unauthorized" } }),
    );

    await page.goto("/app");

    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Home" })).toHaveCount(0);
    expect(await sessionToken(page)).toBeNull();
  });

  test("shows Loading… while /auth/me answers", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("sessionToken", "slow-token");
    });
    await page.route(ME_API, () => undefined);

    await page.goto("/app");

    await expect(page.getByRole("status")).toHaveText("Loading…");
    await expect(page.getByRole("heading", { name: "Home" })).toHaveCount(0);
  });

  for (const path of ["/auth/sign-in", "/auth/sign-up"]) {
    test(`${path} with a valid session goes to /app`, async ({ page }) => {
      await mockSignedIn(page);

      await page.goto(path);

      await expect(page).toHaveURL(/\/app\/?$/);
      await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
    });
  }
});
