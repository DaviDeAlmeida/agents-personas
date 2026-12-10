import { Logger } from "@nestjs/common";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import request from "supertest";
import { IssueAccountConfirmation } from "../../src/modules/auth/application/issue-account-confirmation.use-case.js";
import type { EmailMessage } from "../../src/modules/shared/domain/email-service.js";
import { users, userTokens } from "../../src/modules/shared/infrastructure/database/schema.js";
import { createAccount, createTestApp, type TestApp } from "../support/test-app.js";

const NEUTRAL_RESPONSE = { message: "Check your email to confirm your account." };
const DAY_MS = 24 * 60 * 60 * 1000;
const LINK_PATTERN = /(\S+)\/auth\/confirm-account\?token=([A-Za-z0-9_-]+)/;

let emailCounter = 0;
function uniqueEmail(): string {
  emailCounter += 1;
  return `sign-up-${String(emailCounter)}@example.com`;
}

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    email: uniqueEmail(),
    password: "Analytical1!",
    ...overrides,
  };
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function confirmationLinkOf(message: EmailMessage | undefined) {
  const match = message ? LINK_PATTERN.exec(message.text) : null;
  if (!match?.[1] || !match[2]) throw new Error("No confirmation link in the email.");
  return { url: match[0], origin: match[1], token: match[2] };
}

describe("POST /api/v1/auth/sign-up", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.close();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const signUp = (body: unknown) =>
    request(testApp.app.getHttpServer())
      .post("/api/v1/auth/sign-up")
      .send(body as object);

  async function findUser(email: string) {
    const [user] = await testApp.database.db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async function tokensOf(userId: string) {
    return testApp.database.db.select().from(userTokens).where(eq(userTokens.userId, userId));
  }

  describe("with a new email", () => {
    it("creates a pending account with a bcrypt (cost 12) hash and sends the confirmation (CA01)", async () => {
      const response = await signUp(
        validBody({ email: "  Ada.New@Example.com ", firstName: " Ada ", lastName: " Lovelace " }),
      );

      expect(response.status).toBe(202);
      expect(response.body).toEqual(NEUTRAL_RESPONSE);

      const user = await findUser("ada.new@example.com");
      expect(user).toMatchObject({
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada.new@example.com",
        emailConfirmedAt: null,
      });
      expect(user?.passwordHash).not.toContain("Analytical1!");
      expect(bcrypt.getRounds(user?.passwordHash ?? "")).toBe(12);
      expect(await bcrypt.compare("Analytical1!", user?.passwordHash ?? "")).toBe(true);

      const message = testApp.email.lastSentTo("ada.new@example.com");
      expect(message).toMatchObject({
        template: "account-confirmation",
        subject: "Confirm your Agents Personas account",
      });
      expect(message?.text).toContain("Hi Ada,");
      expect(message?.text).toContain("Confirm account");
      expect(message?.text).toContain("24 hours");
      expect(message?.text).toContain(
        "If you didn't create an account, you can ignore this email.",
      );
    });

    it("links to APP_URL/auth/confirm-account and stores only the SHA-256 of the token for 24 h (CA02)", async () => {
      vi.stubEnv("APP_URL", "https://app.example.test");
      const body = validBody();

      await signUp(body).expect(202);

      const message = testApp.email.lastSentTo(body.email);
      const link = confirmationLinkOf(message);
      expect(link.origin).toBe("https://app.example.test");
      expect(link.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(message?.html).toContain(`href="${link.url}"`);

      const user = await findUser(body.email);
      const tokens = await tokensOf(user?.id ?? "");
      expect(tokens).toHaveLength(1);
      const [token] = tokens;
      expect(token?.purpose).toBe("email_confirmation");
      expect(token?.tokenHash).toBe(sha256(link.token));
      expect(token?.usedAt).toBeNull();
      expect((token?.expiresAt.getTime() ?? 0) - (token?.createdAt.getTime() ?? 0)).toBe(DAY_MS);
    });

    it("still answers 202 and keeps the account when the email provider fails (CA06)", async () => {
      const body = validBody();
      testApp.email.failNextSend("Provider unavailable");

      const response = await signUp(body);

      expect(response.status).toBe(202);
      expect(response.body).toEqual(NEUTRAL_RESPONSE);
      expect(await findUser(body.email)).toBeDefined();
      expect(testApp.email.lastSentTo(body.email)).toBeUndefined();
    });

    it("logs auth.sign_up and auth.confirmation_issued without the email, password or token", async () => {
      const log = vi.spyOn(Logger.prototype, "log");
      const body = validBody();

      await signUp(body).expect(202);

      const user = await findUser(body.email);
      const entries = log.mock.calls.map(([entry]) => entry as Record<string, unknown>);
      expect(entries).toContainEqual({ msg: "auth.sign_up", outcome: "created", userId: user?.id });
      expect(entries).toContainEqual({ msg: "auth.confirmation_issued", userId: user?.id });
      const { token } = confirmationLinkOf(testApp.email.lastSentTo(body.email));
      const serialized = JSON.stringify(log.mock.calls);
      expect(serialized).not.toContain(body.email);
      expect(serialized).not.toContain(body.password);
      expect(serialized).not.toContain(token);
    });

    it("creates a single account for two simultaneous requests with the same email", async () => {
      const email = uniqueEmail();

      const responses = await Promise.all([
        signUp(validBody({ email })),
        signUp(validBody({ email, firstName: "Other" })),
      ]);

      expect(responses.map((response) => response.status)).toEqual([202, 202]);
      expect(responses.map((response) => response.body as unknown)).toEqual([
        NEUTRAL_RESPONSE,
        NEUTRAL_RESPONSE,
      ]);
      const accounts = await testApp.database.db.select().from(users).where(eq(users.email, email));
      expect(accounts).toHaveLength(1);
    });
  });

  describe("with the email of a confirmed account", () => {
    it("answers the same 202, keeps the account and sends sign-up-attempt (CA03)", async () => {
      const account = await createAccount(testApp.database, {
        firstName: "Grace",
        email: uniqueEmail(),
        emailConfirmedAt: new Date(),
      });

      const response = await signUp(
        validBody({ email: account.email.toUpperCase(), firstName: "Changed" }),
      );

      expect(response.status).toBe(202);
      expect(response.body).toEqual(NEUTRAL_RESPONSE);
      expect(await findUser(account.email)).toEqual(account);
      expect(await tokensOf(account.id)).toHaveLength(0);

      const message = testApp.email.lastSentTo(account.email);
      expect(message).toMatchObject({
        template: "sign-up-attempt",
        subject: "Someone tried to sign up with your email",
      });
      expect(message?.text).toContain("Hi Grace,");
      expect(message?.text).toContain("If this wasn't you, no action is needed.");
      expect(message?.text).not.toMatch(/token=/);
      expect(message?.html).not.toMatch(/token=/);
    });
  });

  describe("with the email of an unconfirmed account", () => {
    it("keeps name and password, replaces the previous link and sends a new confirmation (CA04)", async () => {
      const account = await createAccount(testApp.database, { email: uniqueEmail() });
      await testApp.app.get(IssueAccountConfirmation).execute(account);
      const previous = confirmationLinkOf(testApp.email.lastSentTo(account.email));
      const [resetToken] = await testApp.database.db
        .insert(userTokens)
        .values({
          userId: account.id,
          purpose: "password_reset",
          tokenHash: sha256(`reset-${account.id}`),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        })
        .returning();

      const response = await signUp(
        validBody({ email: account.email, firstName: "Changed", password: "Different1!" }),
      );

      expect(response.status).toBe(202);
      expect(response.body).toEqual(NEUTRAL_RESPONSE);
      const user = await findUser(account.email);
      expect(user).toMatchObject({
        firstName: account.firstName,
        lastName: account.lastName,
        passwordHash: account.passwordHash,
        emailConfirmedAt: null,
      });

      const current = confirmationLinkOf(testApp.email.lastSentTo(account.email));
      expect(testApp.email.lastSentTo(account.email)?.template).toBe("account-confirmation");
      expect(current.token).not.toBe(previous.token);
      const tokens = await tokensOf(account.id);
      const confirmationHashes = tokens
        .filter((token) => token.purpose === "email_confirmation")
        .map((token) => token.tokenHash);
      expect(confirmationHashes).toEqual([sha256(current.token)]);
      expect(tokens.map((token) => token.id)).toContain(resetToken?.id);
    });
  });

  describe("with an invalid body (CA05, RN10)", () => {
    it.each([
      ["firstName", "", "First name is required."],
      ["firstName", "   ", "First name is required."],
      ["lastName", "", "Last name is required."],
      ["lastName", "   ", "Last name is required."],
      ["firstName", "a".repeat(101), "Must be 100 characters or fewer."],
      ["lastName", "a".repeat(101), "Must be 100 characters or fewer."],
      ["email", "", "Email is required."],
      ["email", "not-an-email", "Enter a valid email address."],
      ["password", "Ab1!xyz", "Password must be at least 8 characters."],
      ["password", `Ab1!${"a".repeat(69)}`, "Password must be 72 bytes or fewer."],
      [
        "password",
        "abcdefg1!",
        "Password must include an uppercase letter, a number and a symbol.",
      ],
      [
        "password",
        "Abcdefgh!",
        "Password must include an uppercase letter, a number and a symbol.",
      ],
      [
        "password",
        "Abcdefgh1",
        "Password must include an uppercase letter, a number and a symbol.",
      ],
    ])("answers 400 when %s is %j", async (field, value, message) => {
      const body = validBody({ [field]: value });

      const response = await signUp(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        statusCode: 400,
        message: "Validation failed",
        errors: [{ field, message }],
      });
      expect(testApp.email.sent.some((sent) => sent.to === body.email)).toBe(false);
    });

    it("lists every missing field, in form order, and creates nothing", async () => {
      const response = await signUp({});

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        statusCode: 400,
        message: "Validation failed",
        errors: [
          { field: "firstName", message: "First name is required." },
          { field: "lastName", message: "Last name is required." },
          { field: "email", message: "Email is required." },
          { field: "password", message: "Password must be at least 8 characters." },
        ],
      });
    });

    it("does not create the account", async () => {
      const body = validBody({ password: "weak" });

      await signUp(body).expect(400);

      expect(await findUser(body.email)).toBeUndefined();
    });
  });
});
