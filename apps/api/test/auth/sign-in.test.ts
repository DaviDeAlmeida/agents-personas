import { Logger } from "@nestjs/common";
import { eq } from "drizzle-orm";
import request from "supertest";
import { BcryptPasswordHasher } from "../../src/modules/auth/infrastructure/bcrypt-password-hasher.js";
import { sessions } from "../../src/modules/shared/infrastructure/database/schema.js";
import { createAccount, createTestApp, type TestApp } from "../support/test-app.js";

const PASSWORD = "Analytical1!";
const CHROME_ON_WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const INVALID_CREDENTIALS = { statusCode: 401, message: "Invalid email or password" };
const NOT_CONFIRMED = { statusCode: 403, message: "Email not confirmed" };

describe("POST /api/v1/auth/sign-in", () => {
  let testApp: TestApp;
  let passwordHash: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    passwordHash = await new BcryptPasswordHasher().hash(PASSWORD);
  });

  afterAll(async () => {
    await testApp.close();
  });

  beforeEach(() => {
    testApp.email.clear();
  });

  const signIn = (body: unknown, userAgent?: string) => {
    const call = request(testApp.app.getHttpServer()).post("/api/v1/auth/sign-in");
    if (userAgent !== undefined) void call.set("User-Agent", userAgent);
    return call.send(body as object);
  };

  const getMe = (token: string) =>
    request(testApp.app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

  const confirmedAccount = (email: string, overrides: { firstName?: string } = {}) =>
    createAccount(testApp.database, {
      email,
      passwordHash,
      emailConfirmedAt: new Date("2026-12-01T10:00:00.000Z"),
      ...overrides,
    });

  const sessionsOf = (userId: string) =>
    testApp.database.db.select().from(sessions).where(eq(sessions.userId, userId));

  it("opens a session for a confirmed account and emails new-session (CA01)", async () => {
    const account = await confirmedAccount("grace.signin@example.com", { firstName: "Grace" });

    const response = await signIn(
      { email: "  Grace.SignIn@Example.com ", password: PASSWORD },
      CHROME_ON_WINDOWS,
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      sessionToken: expect.any(String) as unknown,
      user: {
        id: account.id,
        firstName: "Grace",
        lastName: "Lovelace",
        email: "grace.signin@example.com",
      },
    });
    const { sessionToken } = response.body as { sessionToken: string };
    const me = await getMe(sessionToken);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ id: account.id });

    expect(testApp.email.sent).toHaveLength(1);
    const email = testApp.email.lastSentTo("grace.signin@example.com");
    expect(email?.template).toBe("new-session");
    expect(email?.subject).toBe("New sign-in to your Agents Personas account");
    expect(email?.text).toContain("Hi Grace,");
    expect(email?.text).toMatch(/[A-Z][a-z]+ \d{1,2}, \d{4} at \d{2}:\d{2} UTC/);
    expect(email?.text).toContain("Chrome on Windows");
    expect(email?.text).toContain("If this wasn't you, reset your password from the sign-in page.");
    expect(email?.text).not.toContain(sessionToken);
  });

  it("names the device Unknown device without a User-Agent", async () => {
    await confirmedAccount("no.agent@example.com");

    await signIn({ email: "no.agent@example.com", password: PASSWORD }, "").expect(200);

    expect(testApp.email.lastSentTo("no.agent@example.com")?.text).toContain("Unknown device");
  });

  it("revokes the open session: only the newest token works (CA02)", async () => {
    await confirmedAccount("two.devices@example.com");
    const credentials = { email: "two.devices@example.com", password: PASSWORD };
    const first = await signIn(credentials).expect(200);

    const second = await signIn(credentials).expect(200);

    const { sessionToken: firstToken } = first.body as { sessionToken: string };
    const { sessionToken: secondToken } = second.body as { sessionToken: string };
    expect((await getMe(firstToken)).status).toBe(401);
    expect((await getMe(secondToken)).status).toBe(200);
  });

  describe("answers the same 401 and creates nothing (CA03)", () => {
    it("for an email without an account", async () => {
      const response = await signIn({ email: "nobody@example.com", password: PASSWORD });

      expect(response.status).toBe(401);
      expect(response.body).toEqual(INVALID_CREDENTIALS);
      expect(testApp.email.sent).toHaveLength(0);
    });

    it("for a wrong password", async () => {
      const account = await confirmedAccount("wrong.password@example.com");

      const response = await signIn({
        email: "wrong.password@example.com",
        password: "Analytical2!",
      });

      expect(response.status).toBe(401);
      expect(response.body).toEqual(INVALID_CREDENTIALS);
      expect(await sessionsOf(account.id)).toHaveLength(0);
      expect(testApp.email.sent).toHaveLength(0);
    });

    it("for an unconfirmed account with a wrong password", async () => {
      await createAccount(testApp.database, { email: "pending.wrong@example.com", passwordHash });

      const response = await signIn({ email: "pending.wrong@example.com", password: "Nope1234!" });

      expect(response.status).toBe(401);
      expect(response.body).toEqual(INVALID_CREDENTIALS);
    });
  });

  it("answers 403 for an unconfirmed account with the right password (CA04)", async () => {
    const account = await createAccount(testApp.database, {
      email: "pending.right@example.com",
      passwordHash,
    });

    const response = await signIn({ email: "pending.right@example.com", password: PASSWORD });

    expect(response.status).toBe(403);
    expect(response.body).toEqual(NOT_CONFIRMED);
    expect(await sessionsOf(account.id)).toHaveLength(0);
    expect(testApp.email.sent).toHaveLength(0);
  });

  it("still answers 200 with a session when the email fails (CA05)", async () => {
    const account = await confirmedAccount("email.down@example.com");
    testApp.email.failNextSend();

    const response = await signIn({ email: "email.down@example.com", password: PASSWORD });

    expect(response.status).toBe(200);
    const open = (await sessionsOf(account.id)).filter((session) => session.revokedAt === null);
    expect(open).toHaveLength(1);
    const { sessionToken } = response.body as { sessionToken: string };
    expect((await getMe(sessionToken)).status).toBe(200);
  });

  describe("answers 400 in the validation format for an invalid body (FA08)", () => {
    it.each([
      [
        "an empty body",
        {},
        [
          { field: "email", message: "Email is required." },
          { field: "password", message: "Password is required." },
        ],
      ],
      [
        "an invalid email and an empty password",
        { email: "ada@", password: "" },
        [
          { field: "email", message: "Enter a valid email address." },
          { field: "password", message: "Password is required." },
        ],
      ],
      [
        "a password over 72 bytes",
        { email: "ada@example.com", password: "é".repeat(37) },
        [{ field: "password", message: "Password must be 72 bytes or fewer." }],
      ],
    ])("%s", async (_case, body, errors) => {
      const response = await signIn(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ statusCode: 400, message: "Validation failed", errors });
    });

    it("accepts a weak password: no strength policy on sign-in", async () => {
      await confirmedAccount("weak@example.com");

      const response = await signIn({ email: "weak@example.com", password: "a" });

      expect(response.status).toBe(401);
    });
  });

  describe("observability", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    const logEntries = (spy: { mock: { calls: unknown[][] } }) =>
      spy.mock.calls.map(([entry]) => entry as Record<string, unknown>);

    it("logs auth.sign_in success, session.revoked with the previous session, and no secrets", async () => {
      const account = await confirmedAccount("logs.success@example.com");
      const credentials = { email: "logs.success@example.com", password: PASSWORD };
      await signIn(credentials).expect(200);
      const [previous] = await sessionsOf(account.id);
      const log = vi.spyOn(Logger.prototype, "log");

      const response = await signIn(credentials, CHROME_ON_WINDOWS).expect(200);

      const entries = logEntries(log);
      expect(entries).toContainEqual({
        msg: "auth.sign_in",
        outcome: "success",
        userId: account.id,
      });
      expect(entries).toContainEqual({
        msg: "session.revoked",
        userId: account.id,
        sessionId: previous?.id,
      });
      const serialized = JSON.stringify(log.mock.calls);
      const { sessionToken } = response.body as { sessionToken: string };
      expect(serialized).not.toContain(PASSWORD);
      expect(serialized).not.toContain(sessionToken);
      expect(serialized).not.toContain("logs.success@example.com");
      expect(serialized).not.toContain("Chrome/131");
    });

    it("logs invalid_credentials without a userId for an unknown email", async () => {
      const log = vi.spyOn(Logger.prototype, "log");

      await signIn({ email: "logs.nobody@example.com", password: PASSWORD }).expect(401);

      expect(logEntries(log)).toContainEqual({
        msg: "auth.sign_in",
        outcome: "invalid_credentials",
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain("logs.nobody@example.com");
    });

    it("logs unconfirmed with the userId", async () => {
      const account = await createAccount(testApp.database, {
        email: "logs.pending@example.com",
        passwordHash,
      });
      const log = vi.spyOn(Logger.prototype, "log");

      await signIn({ email: "logs.pending@example.com", password: PASSWORD }).expect(403);

      expect(logEntries(log)).toContainEqual({
        msg: "auth.sign_in",
        outcome: "unconfirmed",
        userId: account.id,
      });
    });
  });
});
