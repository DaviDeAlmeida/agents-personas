import { Logger } from "@nestjs/common";
import { eq } from "drizzle-orm";
import request from "supertest";
import { CreateSession } from "../../src/modules/auth/application/create-session.use-case.js";
import { generateUserToken, hashUserToken } from "../../src/modules/auth/domain/user-token.js";
import {
  sessions,
  users,
  userTokens,
} from "../../src/modules/shared/infrastructure/database/schema.js";
import { createAccount, createTestApp, type TestApp } from "../support/test-app.js";

const HOUR_MS = 60 * 60 * 1000;
const INVALID_LINK = { statusCode: 400, message: "Invalid or expired link" };
const TOO_LONG = "Token must be 128 characters or fewer.";

describe("POST /api/v1/auth/confirm-account", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.close();
  });

  const confirm = (body: unknown) =>
    request(testApp.app.getHttpServer())
      .post("/api/v1/auth/confirm-account")
      .send(body as object);

  const getMe = (token: string) =>
    request(testApp.app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

  /** Stores a token for the account and returns the plain token, as the email link carries it. */
  async function issueToken(
    userId: string,
    overrides: Partial<typeof userTokens.$inferInsert> = {},
  ): Promise<string> {
    const token = generateUserToken();
    await testApp.database.db.insert(userTokens).values({
      userId,
      purpose: "email_confirmation",
      tokenHash: hashUserToken(token),
      expiresAt: new Date(Date.now() + 24 * HOUR_MS),
      ...overrides,
    });
    return token;
  }

  async function findUser(id: string) {
    const [user] = await testApp.database.db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async function findToken(token: string) {
    const [row] = await testApp.database.db
      .select()
      .from(userTokens)
      .where(eq(userTokens.tokenHash, hashUserToken(token)));
    return row;
  }

  it("confirms the account, uses the token and returns a working session (CA01)", async () => {
    const account = await createAccount(testApp.database, {
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace.confirm@example.com",
    });
    const token = await issueToken(account.id);

    const response = await confirm({ token });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      sessionToken: expect.any(String) as unknown,
      user: {
        id: account.id,
        firstName: "Grace",
        lastName: "Hopper",
        email: "grace.confirm@example.com",
      },
    });
    expect((await findUser(account.id))?.emailConfirmedAt).toBeInstanceOf(Date);
    expect((await findToken(token))?.usedAt).toBeInstanceOf(Date);

    const { sessionToken } = response.body as { sessionToken: string };
    const me = await getMe(sessionToken);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ id: account.id });
  });

  it("refuses the same token a second time (CA02)", async () => {
    const account = await createAccount(testApp.database);
    const token = await issueToken(account.id);
    await confirm({ token }).expect(200);

    const response = await confirm({ token });

    expect(response.status).toBe(400);
    expect(response.body).toEqual(INVALID_LINK);
  });

  describe("refuses with the generic 400 and keeps the account pending (CA03)", () => {
    it("an expired token", async () => {
      const account = await createAccount(testApp.database);
      const token = await issueToken(account.id, { expiresAt: new Date(Date.now() - 1000) });

      const response = await confirm({ token });

      expect(response.status).toBe(400);
      expect(response.body).toEqual(INVALID_LINK);
      expect((await findUser(account.id))?.emailConfirmedAt).toBeNull();
      expect((await findToken(token))?.usedAt).toBeNull();
    });

    it("an unknown token", async () => {
      const response = await confirm({ token: generateUserToken() });

      expect(response.status).toBe(400);
      expect(response.body).toEqual(INVALID_LINK);
    });

    it("a password_reset token", async () => {
      const account = await createAccount(testApp.database);
      const token = await issueToken(account.id, { purpose: "password_reset" });

      const response = await confirm({ token });

      expect(response.status).toBe(400);
      expect(response.body).toEqual(INVALID_LINK);
      expect((await findUser(account.id))?.emailConfirmedAt).toBeNull();
      expect((await findToken(token))?.usedAt).toBeNull();
    });
  });

  it("keeps the original confirmation date of an account confirmed before (FA03)", async () => {
    const confirmedAt = new Date("2026-12-01T10:00:00.000Z");
    const account = await createAccount(testApp.database, { emailConfirmedAt: confirmedAt });
    const token = await issueToken(account.id);

    const response = await confirm({ token });

    expect(response.status).toBe(200);
    expect((await findUser(account.id))?.emailConfirmedAt).toEqual(confirmedAt);
    expect((await findToken(token))?.usedAt).toBeInstanceOf(Date);
  });

  it("confirms only once when two requests carry the same token (RN02)", async () => {
    const account = await createAccount(testApp.database);
    const token = await issueToken(account.id);

    const responses = await Promise.all([confirm({ token }), confirm({ token })]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
    const sessionsOfAccount = await testApp.database.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, account.id));
    expect(sessionsOfAccount).toHaveLength(1);
  });

  it("revokes the open session of the account; only the new one works (CA04)", async () => {
    const account = await createAccount(testApp.database);
    const previous = await testApp.app.get(CreateSession).execute(account.id);
    const token = await issueToken(account.id);

    const response = await confirm({ token });

    const { sessionToken } = response.body as { sessionToken: string };
    expect((await getMe(previous.token)).status).toBe(401);
    expect((await getMe(sessionToken)).status).toBe(200);
  });

  it("sends no email (CA05)", async () => {
    const account = await createAccount(testApp.database);
    const token = await issueToken(account.id);
    testApp.email.clear();

    await confirm({ token }).expect(200);

    expect(testApp.email.sent).toHaveLength(0);
  });

  describe("answers 400 in the validation format for an invalid body (RN07)", () => {
    it.each([
      ["without token", {}, "Token is required."],
      ["with an empty token", { token: "" }, "Token is required."],
      ["with a non-string token", { token: 42 }, "Token is required."],
      ["with a token over 128 characters", { token: "a".repeat(129) }, TOO_LONG],
    ])("%s", async (_case, body, message) => {
      const response = await confirm(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        statusCode: 400,
        message: "Validation failed",
        errors: [{ field: "token", message }],
      });
    });
  });

  describe("observability", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("logs auth.account_confirmed with the userId and never the tokens", async () => {
      const log = vi.spyOn(Logger.prototype, "log");
      const account = await createAccount(testApp.database);
      const token = await issueToken(account.id);

      const response = await confirm({ token });

      const entries = log.mock.calls.map(([entry]) => entry as Record<string, unknown>);
      expect(entries).toContainEqual({ msg: "auth.account_confirmed", userId: account.id });
      const { sessionToken } = response.body as { sessionToken: string };
      const serialized = JSON.stringify(log.mock.calls);
      expect(serialized).not.toContain(token);
      expect(serialized).not.toContain(sessionToken);
      expect(serialized).not.toContain(account.email);
    });

    it.each([
      ["unknown", () => Promise.resolve(generateUserToken())],
      [
        "expired",
        async () => {
          const account = await createAccount(testApp.database);
          return issueToken(account.id, { expiresAt: new Date(Date.now() - 1000) });
        },
      ],
      [
        "used",
        async () => {
          const account = await createAccount(testApp.database);
          return issueToken(account.id, { usedAt: new Date() });
        },
      ],
    ] as const)(
      "logs auth.confirmation_rejected with the %s reason and never the token",
      async (reason, arrange) => {
        const token = await arrange();
        const warn = vi.spyOn(Logger.prototype, "warn");

        await confirm({ token }).expect(400);

        expect(warn).toHaveBeenCalledWith({ msg: "auth.confirmation_rejected", reason });
        expect(JSON.stringify(warn.mock.calls)).not.toContain(token);
      },
    );
  });
});
