import { Logger } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import request from "supertest";
import { CreateSession } from "../../src/modules/auth/application/create-session.use-case.js";
import type { EmailMessage } from "../../src/modules/shared/domain/email-service.js";
import { users, userTokens } from "../../src/modules/shared/infrastructure/database/schema.js";
import { ManualDeferredTasks } from "../../src/modules/shared/testing/manual-deferred-tasks.js";
import { createAccount, createTestApp, type TestApp } from "../support/test-app.js";

const NEUTRAL_RESPONSE = {
  message: "If an account exists for this email, we sent a password reset link.",
};
const HOUR_MS = 60 * 60 * 1000;
const LINK_PATTERN = /(\S+)\/auth\/reset-password\?token=([A-Za-z0-9_-]+)/;

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function resetLinkOf(message: EmailMessage | undefined) {
  const match = message ? LINK_PATTERN.exec(message.text) : null;
  if (!match?.[1] || !match[2]) throw new Error("No reset link in the email.");
  return { url: match[0], origin: match[1], token: match[2] };
}

describe("POST /api/v1/auth/forgot-password", () => {
  let testApp: TestApp;
  const deferredTasks = new ManualDeferredTasks();

  beforeAll(async () => {
    testApp = await createTestApp({ deferredTasks });
  });

  afterAll(async () => {
    await testApp.close();
  });

  beforeEach(async () => {
    await deferredTasks.settle();
    deferredTasks.failures.length = 0;
    testApp.email.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  const forgotPassword = (body: unknown) =>
    request(testApp.app.getHttpServer())
      .post("/api/v1/auth/forgot-password")
      .send(body as object);

  const tokensOf = (userId: string) =>
    testApp.database.db.select().from(userTokens).where(eq(userTokens.userId, userId));

  const allTokens = () => testApp.database.db.select().from(userTokens);

  const confirmedAccount = (email: string, firstName = "Ada") =>
    createAccount(testApp.database, {
      email,
      firstName,
      emailConfirmedAt: new Date("2026-12-01T10:00:00.000Z"),
    });

  it("answers 202 before anything happens, then stores the token and emails the link (CA01)", async () => {
    vi.stubEnv("APP_URL", "http://app.test/");
    const account = await confirmedAccount("grace.reset@example.com", "Grace");

    const response = await forgotPassword({ email: "  Grace.Reset@Example.COM " });

    expect(response.status).toBe(202);
    expect(response.body).toEqual(NEUTRAL_RESPONSE);
    expect(deferredTasks.pendingCount).toBe(1);
    expect(await tokensOf(account.id)).toHaveLength(0);
    expect(testApp.email.sent).toHaveLength(0);

    const before = Date.now();
    await deferredTasks.settle();

    expect(deferredTasks.failures).toEqual([]);
    const email = testApp.email.lastSentTo("grace.reset@example.com");
    expect(testApp.email.sent).toHaveLength(1);
    expect(email?.template).toBe("password-reset");
    expect(email?.subject).toBe("Reset your Agents Personas password");
    expect(email?.text).toContain("Hi Grace,");
    const link = resetLinkOf(email);
    expect(link.origin).toBe("http://app.test");
    expect(link.token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const [token, ...others] = await tokensOf(account.id);
    expect(others).toHaveLength(0);
    expect(token?.purpose).toBe("password_reset");
    expect(token?.tokenHash).toBe(sha256(link.token));
    expect(token?.tokenHash).not.toContain(link.token);
    expect(token?.usedAt).toBeNull();
    const createdAt = token?.createdAt.getTime() ?? 0;
    expect(createdAt).toBeGreaterThanOrEqual(before - 1000);
    expect(token?.expiresAt.getTime()).toBe(createdAt + HOUR_MS);
  });

  it("answers the same 202 for an email without an account and stores or sends nothing (CA02)", async () => {
    const tokensBefore = await allTokens();

    const response = await forgotPassword({ email: "nobody.reset@example.com" });

    expect(response.status).toBe(202);
    expect(response.body).toEqual(NEUTRAL_RESPONSE);
    expect(deferredTasks.pendingCount).toBe(1);

    await deferredTasks.settle();

    expect(deferredTasks.failures).toEqual([]);
    expect(await allTokens()).toHaveLength(tokensBefore.length);
    expect(testApp.email.sent).toHaveLength(0);
  });

  it("sends the link to an unconfirmed account too (CA03)", async () => {
    const account = await createAccount(testApp.database, { email: "pending.reset@example.com" });

    const response = await forgotPassword({ email: "pending.reset@example.com" });
    await deferredTasks.settle();

    expect(response.status).toBe(202);
    expect(response.body).toEqual(NEUTRAL_RESPONSE);
    const link = resetLinkOf(testApp.email.lastSentTo("pending.reset@example.com"));
    const [token, ...others] = await tokensOf(account.id);
    expect(others).toHaveLength(0);
    expect(token?.purpose).toBe("password_reset");
    expect(token?.tokenHash).toBe(sha256(link.token));
  });

  it("keeps only the token of the latest request (CA04)", async () => {
    const account = await confirmedAccount("twice.reset@example.com");

    await forgotPassword({ email: "twice.reset@example.com" }).expect(202);
    await deferredTasks.settle();
    const first = resetLinkOf(testApp.email.lastSentTo("twice.reset@example.com"));
    await forgotPassword({ email: "twice.reset@example.com" }).expect(202);
    await deferredTasks.settle();
    const second = resetLinkOf(testApp.email.lastSentTo("twice.reset@example.com"));

    expect(second.token).not.toBe(first.token);
    const tokens = await tokensOf(account.id);
    expect(tokens.map((token) => token.tokenHash)).toEqual([sha256(second.token)]);
  });

  it("keeps the email confirmation token: only password_reset tokens are replaced", async () => {
    const account = await createAccount(testApp.database, { email: "both.reset@example.com" });
    await testApp.database.db.insert(userTokens).values({
      userId: account.id,
      purpose: "email_confirmation",
      tokenHash: sha256("confirmation-token"),
      expiresAt: new Date(Date.now() + HOUR_MS),
    });

    await forgotPassword({ email: "both.reset@example.com" }).expect(202);
    await deferredTasks.settle();

    const purposes = (await tokensOf(account.id)).map((token) => token.purpose).sort();
    expect(purposes).toEqual(["email_confirmation", "password_reset"]);
  });

  it("answers without waiting for a failing email and changes no password or session (CA05)", async () => {
    const account = await confirmedAccount("down.reset@example.com");
    const session = await testApp.app.get(CreateSession).execute(account.id);
    testApp.email.failNextSend();

    const response = await forgotPassword({ email: "down.reset@example.com" });

    expect(response.status).toBe(202);
    expect(response.body).toEqual(NEUTRAL_RESPONSE);
    expect(deferredTasks.pendingCount).toBe(1);

    await deferredTasks.settle();

    expect(deferredTasks.failures).toEqual([]);
    expect(testApp.email.sent).toHaveLength(0);
    expect(await tokensOf(account.id)).toHaveLength(1);
    const [stored] = await testApp.database.db.select().from(users).where(eq(users.id, account.id));
    expect(stored?.passwordHash).toBe(account.passwordHash);
    const me = await request(testApp.app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${session.token}`);
    expect(me.status).toBe(200);
  });

  describe("answers 400 in the validation format and schedules nothing (FA04)", () => {
    it.each([
      ["an empty body", {}, "Email is required."],
      ["an empty email", { email: "   " }, "Email is required."],
      ["an invalid email", { email: "ada@" }, "Enter a valid email address."],
    ])("%s", async (_case, body, message) => {
      const response = await forgotPassword(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        statusCode: 400,
        message: "Validation failed",
        errors: [{ field: "email", message }],
      });
      expect(deferredTasks.pendingCount).toBe(0);
    });
  });

  describe("observability", () => {
    const logEntries = (spy: { mock: { calls: unknown[][] } }) =>
      spy.mock.calls.map(([entry]) => entry as Record<string, unknown>);

    it("logs issued with the userId and never the email or the token", async () => {
      const account = await confirmedAccount("logs.reset@example.com");
      const log = vi.spyOn(Logger.prototype, "log");

      await forgotPassword({ email: "logs.reset@example.com" }).expect(202);
      await deferredTasks.settle();

      expect(logEntries(log)).toContainEqual({
        msg: "auth.password_reset_requested",
        outcome: "issued",
        userId: account.id,
      });
      const { token } = resetLinkOf(testApp.email.lastSentTo("logs.reset@example.com"));
      const serialized = JSON.stringify(log.mock.calls);
      expect(serialized).not.toContain("logs.reset@example.com");
      expect(serialized).not.toContain(token);
    });

    it("logs no_account without a userId nor the email", async () => {
      const log = vi.spyOn(Logger.prototype, "log");

      await forgotPassword({ email: "logs.nobody.reset@example.com" }).expect(202);
      await deferredTasks.settle();

      expect(logEntries(log)).toContainEqual({
        msg: "auth.password_reset_requested",
        outcome: "no_account",
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain("logs.nobody.reset@example.com");
    });
  });
});
