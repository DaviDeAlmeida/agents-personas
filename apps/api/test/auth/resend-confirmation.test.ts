import { type INestApplication, Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import type { App } from "supertest/types.js";
import { AppModule } from "../../src/app.module.js";
import { generateUserToken, hashUserToken } from "../../src/modules/auth/domain/user-token.js";
import { DeferredTasks } from "../../src/modules/shared/domain/deferred-tasks.js";
import { EmailService } from "../../src/modules/shared/domain/email-service.js";
import { DATABASE } from "../../src/modules/shared/infrastructure/database/database.js";
import { userTokens } from "../../src/modules/shared/infrastructure/database/schema.js";
import { configureApp } from "../../src/modules/shared/interface/http/configure-app.js";
import { InMemoryEmailService } from "../../src/modules/shared/testing/in-memory-email-service.js";
import { ManualDeferredTasks } from "../../src/modules/shared/testing/manual-deferred-tasks.js";
import { createAccount } from "../support/test-app.js";
import { createTestDatabase, type TestDatabase } from "../support/test-database.js";

const HOUR_MS = 60 * 60 * 1000;
const NEUTRAL_RESPONSE = {
  message: "If your account still needs confirmation, we sent a new link.",
};

describe("POST /api/v1/auth/resend-confirmation", () => {
  let app: INestApplication<App>;
  let database: TestDatabase;
  let email: InMemoryEmailService;
  let deferredTasks: ManualDeferredTasks;

  beforeAll(async () => {
    database = await createTestDatabase();
    email = new InMemoryEmailService();
    deferredTasks = new ManualDeferredTasks();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DATABASE)
      .useValue(database.db)
      .overrideProvider(EmailService)
      .useValue(email)
      .overrideProvider(DeferredTasks)
      .useValue(deferredTasks)
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await deferredTasks.settle();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  const resend = (body: unknown) =>
    request(app.getHttpServer())
      .post("/api/v1/auth/resend-confirmation")
      .send(body as object);

  const confirm = (token: string) =>
    request(app.getHttpServer()).post("/api/v1/auth/confirm-account").send({ token });

  /** Stores a confirmation token for the account and returns the plain token. */
  async function issueToken(userId: string): Promise<string> {
    const token = generateUserToken();
    await database.db.insert(userTokens).values({
      userId,
      purpose: "email_confirmation",
      tokenHash: hashUserToken(token),
      expiresAt: new Date(Date.now() + 24 * HOUR_MS),
    });
    return token;
  }

  const tokensOf = (userId: string) =>
    database.db.select().from(userTokens).where(eq(userTokens.userId, userId));

  /** The plain token of the confirmation link in the last email sent to `to`. */
  function emailedToken(to: string): string {
    const text = email.lastSentTo(to)?.text ?? "";
    const match = /token=([^\s&"]+)/.exec(text);
    if (!match?.[1]) throw new Error(`No confirmation link emailed to ${to}.`);
    return decodeURIComponent(match[1]);
  }

  it("answers 202 first, then replaces the token and emails a new link (CA01)", async () => {
    const account = await createAccount(database, { email: "pending.resend@example.com" });
    const previousToken = await issueToken(account.id);

    const response = await resend({ email: "  Pending.Resend@Example.COM " });

    expect(response.status).toBe(202);
    expect(response.body).toEqual(NEUTRAL_RESPONSE);
    // RN03: nothing happened yet when the response was sent.
    expect(deferredTasks.pendingCount).toBe(1);
    expect(email.lastSentTo("pending.resend@example.com")).toBeUndefined();

    const before = Date.now();
    await deferredTasks.settle();

    const tokens = await tokensOf(account.id);
    expect(tokens).toHaveLength(1);
    const [newToken] = tokens;
    expect(newToken?.tokenHash).not.toBe(hashUserToken(previousToken));
    expect(newToken?.purpose).toBe("email_confirmation");
    const ttl = (newToken?.expiresAt.getTime() ?? 0) - before;
    expect(ttl).toBeGreaterThan(24 * HOUR_MS - 60_000);
    expect(ttl).toBeLessThanOrEqual(24 * HOUR_MS + 60_000);
    expect(email.lastSentTo("pending.resend@example.com")?.template).toBe("account-confirmation");
    expect(newToken?.tokenHash).toBe(hashUserToken(emailedToken("pending.resend@example.com")));
    expect(deferredTasks.failures).toEqual([]);
  });

  it("confirms with the new link and refuses the previous one (CA02)", async () => {
    const account = await createAccount(database, { email: "links.resend@example.com" });
    const previousToken = await issueToken(account.id);
    await resend({ email: "links.resend@example.com" }).expect(202);
    await deferredTasks.settle();

    await confirm(previousToken).expect(400);
    await confirm(emailedToken("links.resend@example.com")).expect(200);
  });

  it("keeps only the link of the second of two requests (RN05)", async () => {
    await createAccount(database, { email: "twice.resend@example.com" });
    await resend({ email: "twice.resend@example.com" }).expect(202);
    await deferredTasks.settle();
    const firstLink = emailedToken("twice.resend@example.com");
    await resend({ email: "twice.resend@example.com" }).expect(202);
    await deferredTasks.settle();

    await confirm(firstLink).expect(400);
    await confirm(emailedToken("twice.resend@example.com")).expect(200);
  });

  describe("answers the same 202 and changes nothing (CA03)", () => {
    it("for a confirmed account", async () => {
      const account = await createAccount(database, {
        email: "confirmed.resend@example.com",
        emailConfirmedAt: new Date(),
      });
      email.clear();

      const response = await resend({ email: "confirmed.resend@example.com" });

      expect(response.status).toBe(202);
      expect(response.body).toEqual(NEUTRAL_RESPONSE);
      await deferredTasks.settle();
      expect(await tokensOf(account.id)).toEqual([]);
      expect(email.sent).toEqual([]);
    });

    it("for an email without an account", async () => {
      email.clear();
      const tokensBefore = await database.db.select().from(userTokens);

      const response = await resend({ email: "nobody.resend@example.com" });

      expect(response.status).toBe(202);
      expect(response.body).toEqual(NEUTRAL_RESPONSE);
      await deferredTasks.settle();
      expect(await database.db.select().from(userTokens)).toEqual(tokensBefore);
      expect(email.sent).toEqual([]);
    });
  });

  describe("does not wait for the email (CA04)", () => {
    it("answers 202 while the provider is still sending", async () => {
      await createAccount(database, { email: "slow.resend@example.com" });
      let finishSending: () => void = () => undefined;
      const send = vi.spyOn(email, "send").mockImplementation(
        () =>
          new Promise((resolve) => {
            finishSending = () => {
              resolve({ ok: true, messageId: "slow" });
            };
          }),
      );

      const response = await resend({ email: "slow.resend@example.com" });
      expect(response.status).toBe(202);

      const settled = deferredTasks.settle();
      await vi.waitFor(() => {
        expect(send).toHaveBeenCalledTimes(1);
      });
      finishSending();
      await settled;
    });

    it("answers 202 when the provider fails, and the task does not fail", async () => {
      await createAccount(database, { email: "failing.resend@example.com" });
      email.failNextSend("Provider unavailable");

      const response = await resend({ email: "failing.resend@example.com" });

      expect(response.status).toBe(202);
      expect(response.body).toEqual(NEUTRAL_RESPONSE);
      await deferredTasks.settle();
      expect(deferredTasks.failures).toEqual([]);
    });
  });

  it.each([
    [{}, "Email is required."],
    [{ email: "" }, "Email is required."],
    [{ email: "not-an-email" }, "Enter a valid email address."],
  ])("refuses an invalid body %j with the standard 400 (FA04)", async (body, message) => {
    const response = await resend(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      statusCode: 400,
      message: "Validation failed",
      errors: [{ field: "email", message }],
    });
    expect(deferredTasks.pendingCount).toBe(0);
  });

  describe("logs", () => {
    const logEntries = (spy: { mock: { calls: unknown[][] } }) =>
      spy.mock.calls.map(([entry]) => entry as Record<string, unknown>);

    it.each([
      ["issued", { emailConfirmedAt: null }],
      ["already_confirmed", { emailConfirmedAt: new Date() }],
    ] as const)("logs %s with the userId and without the email", async (outcome, overrides) => {
      const address = `logs.${outcome}@example.com`;
      const account = await createAccount(database, { email: address, ...overrides });
      const log = vi.spyOn(Logger.prototype, "log");

      await resend({ email: address }).expect(202);
      await deferredTasks.settle();

      expect(logEntries(log)).toContainEqual({
        msg: "auth.confirmation_resend_requested",
        outcome,
        userId: account.id,
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain(address);
    });

    it("logs no_account without a userId", async () => {
      const log = vi.spyOn(Logger.prototype, "log");

      await resend({ email: "logs.nobody.resend@example.com" }).expect(202);
      await deferredTasks.settle();

      expect(logEntries(log)).toContainEqual({
        msg: "auth.confirmation_resend_requested",
        outcome: "no_account",
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain("logs.nobody.resend@example.com");
    });
  });
});
