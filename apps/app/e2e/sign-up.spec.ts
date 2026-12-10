import { expect, type Page, test } from "@playwright/test";

const SIGN_UP_API = "**/api/v1/auth/sign-up";
const NEUTRAL_RESPONSE = { message: "Check your email to confirm your account." };

/** Simulates POST /api/v1/auth/sign-up and records the bodies it received. */
async function mockSignUp(page: Page, status = 202, body: unknown = NEUTRAL_RESPONSE) {
  const requests: unknown[] = [];
  await page.route(SIGN_UP_API, async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status, json: body });
  });
  return requests;
}

async function fillForm(page: Page, password = "Analytical1!") {
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Email").fill("Ada@Example.com");
  await page.getByLabel("Password").fill(password);
}

test.describe("/auth/sign-up", () => {
  test("shows the sign-up form in the public layout", async ({ page }) => {
    await page.goto("/auth/sign-up");

    await expect(page).toHaveTitle("Create your account · Agents Personas");
    const main = page.getByRole("main");
    await expect(main.getByText("Agents Personas")).toBeVisible();
    await expect(
      main.getByRole("heading", { level: 1, name: "Create your account" }),
    ).toBeVisible();
    await expect(page.getByLabel("Password")).toHaveAccessibleDescription(
      "At least 8 characters, with an uppercase letter, a number and a symbol.",
    );
  });

  test("shows the field errors and calls no API for an empty form or a weak password (CA07)", async ({
    page,
  }) => {
    const requests = await mockSignUp(page);
    await page.goto("/auth/sign-up");

    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("First name is required.")).toBeVisible();
    await expect(page.getByText("Last name is required.")).toBeVisible();
    await expect(page.getByText("Email is required.")).toBeVisible();
    await expect(page.getByText("Password must be at least 8 characters.")).toBeVisible();
    await expect(page.getByLabel("First name")).toBeFocused();

    await fillForm(page, "password1");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(
      page.getByText("Password must include an uppercase letter, a number and a symbol."),
    ).toBeVisible();
    await expect(page.getByLabel("Password")).toBeFocused();
    expect(requests).toHaveLength(0);
  });

  test("shows Check your email with the email after a 202 (CA07)", async ({ page }) => {
    const requests = await mockSignUp(page);
    await page.goto("/auth/sign-up");

    await fillForm(page);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeFocused();
    await expect(
      page.getByText(
        "We sent a confirmation link to ada@example.com. The link expires in 24 hours.",
      ),
    ).toBeVisible();
    expect(requests).toEqual([
      {
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        password: "Analytical1!",
      },
    ]);
  });

  test("keeps the data and shows an alert when the API fails (FA05)", async ({ page }) => {
    await mockSignUp(page, 500, { statusCode: 500, message: "Internal server error" });
    await page.goto("/auth/sign-up");

    await fillForm(page);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByRole("alert")).toHaveText("Something went wrong. Please try again.");
    await expect(page.getByLabel("First name")).toHaveValue("Ada");
    await expect(page.getByLabel("Password")).toHaveValue("Analytical1!");
  });

  test("can be filled and sent with the keyboard only, in field order (CA08)", async ({ page }) => {
    const requests = await mockSignUp(page);
    await page.goto("/auth/sign-up");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();

    const steps: [string, string][] = [
      ["First name", "Ada"],
      ["Last name", "Lovelace"],
      ["Email", "ada@example.com"],
      ["Password", "Analytical1!"],
    ];
    for (const [label, value] of steps) {
      await page.keyboard.press("Tab");
      await expect(page.getByLabel(label)).toBeFocused();
      await page.keyboard.type(value);
    }
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Create account" })).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    expect(requests).toHaveLength(1);
  });

  for (const width of [360, 768, 1280]) {
    test(`has no horizontal scroll at ${String(width)}px (CA08)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/auth/sign-up");

      await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflows).toBe(false);
    });
  }
});
