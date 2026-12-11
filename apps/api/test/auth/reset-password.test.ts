import { Logger } from "@nestjs/common";
import { eq } from "drizzle-orm";
import request from "supertest";
import { CreateSession } from "../../src/modules/auth/application/create-session.use-case.js";
import { generateUserToken, hashUserToken } from "../../src/modules/auth/domain/user-token.js";
import { BcryptPasswordHasher } from "../../src/modules/auth/infrastructure/bcrypt-password-hasher.js";
import {
  sessions,
  users,
  userTokens,
} from "../../src/modules/shared/infrastructure/database/schema.js";
import { createAccount, createTestApp, type TestApp } from "../support/test-app.js";

const HOUR_MS = 60 * 60 * 1000;
const OLD_PASSWORD = "Analytical1!";
const NEW_PASSWORD = "Engine#2026";
const INVALID_LINK = { statusCode: 400, message: "Invalid or expired link" };
const RESET_RESPONSE = { message: "Your password has been reset." };

describe("POST /api/v1/auth/reset-password", () => {
  let testApp: TestApp;
  let oldPasswordHash: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    oldPasswordHash = await new BcryptPasswordHasher().hash(OLD_PASSWORD);
  });

  afterAll(async () => {
    await testApp.close();
  });

  beforeEach(() => {
    testApp.email.clear();
  });

  const reset = (body: unknown) =>
    request(testApp.app.getHttpServer())
      .post("/api/v1/auth/reset-password")
      .send(body as object);

  const validBody = (token: string) => ({
    token,
    password: NEW_PASSWORD,
    passwordConfirmation: NEW_PASSWORD,
  });

  const signIn = (email: string, password: string) =>
    request(testApp.app.getHttpServer()).post("/api/v1/auth/sign-in").send({ email, password });

  const getMe = (token: string) =>
    request(testApp.app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

  const account = (overrides: Partial<typeof users.$inferInsert> = {}) =>
    createAccount(testApp.database, {
      passwordHash: oldPasswordHash,
      emailConfirmedAt: new Date("2026-12-01T10:00:00.000Z"),
      ...overrides,
    });

  /** Stores a token for the account and returns the plain token, as the email link carries it. */
  async function issueToken(
    userId: string,
    overrides: Partial<typeof userTokens.$inferInsert> = {},
  ): Promise<string> {
    const token = generateUserToken();
    await testApp.database.db.insert(userTokens).values({
      userId,
      purpose: "password_reset",
      tokenHash: hashUserToken(token),
      expiresAt: new Date(Date.now() + HOUR_MS),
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

  const sessionsOf = (userId: string) =>
    testApp.database.db.select().from(sessions).where(eq(sessions.userId, userId));

  it("changes the password, uses the token and emails password-changed (CA01)", async () => {
    const user = await account({ firstName: "Grace", email: "grace.reset@example.com" });
    const token = await issueToken(user.id);

    const response = await reset(validBody(token));

    expect(response.status).toBe(200);
    expect(response.body).toEqual(RESET_RESPONSE);
    expect((await findToken(token))?.usedAt).toBeInstanceOf(Date);

    const email = testApp.email.lastSentTo("grace.reset@example.com");
    expect(email?.template).toBe("password-changed");
    expect(email?.subject).toBe("Your Agents Personas password was changed");
    expect(email?.text).toContain("Hi Grace,");
    expect(email?.text).not.toContain(token);

    expect((await signIn("grace.reset@example.com", OLD_PASSWORD)).status).toBe(401);
    expect((await signIn("grace.reset@example.com", NEW_PASSWORD)).status).toBe(200);
  });

  it("revokes the open session of the account and opens none (CA02, RN06, RN08)", async () => {
    const user = await account();
    const open = await testApp.app.get(CreateSession).execute(user.id);
    const token = await issueToken(user.id);

    await reset(validBody(token)).expect(200);

    expect((await getMe(open.token)).status).toBe(401);
    const rows = await sessionsOf(user.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.revokedAt).toBeInstanceOf(Date);
  });

  it("confirms an account that was not confirmed (CA03, FA04)", async () => {
    const user = await account({ emailConfirmedAt: null });
    const token = await issueToken(user.id);

    await reset(validBody(token)).expect(200);

    expect((await findUser(user.id))?.emailConfirmedAt).toBeInstanceOf(Date);
    expect((await signIn(user.email, NEW_PASSWORD)).status).toBe(200);
  });

  it("keeps the original confirmation date of a confirmed account", async () => {
    const confirmedAt = new Date("2026-12-01T10:00:00.000Z");
    const user = await account({ emailConfirmedAt: confirmedAt });
    const token = await issueToken(user.id);

    await reset(validBody(token)).expect(200);

    expect((await findUser(user.id))?.emailConfirmedAt).toEqual(confirmedAt);
  });

  it("keeps the 200 when the email provider fails (FA05)", async () => {
    const user = await account();
    const token = await issueToken(user.id);
    testApp.email.failNextSend("Provider unavailable");

    const response = await reset(validBody(token));

    expect(response.status).toBe(200);
    expect(response.body).toEqual(RESET_RESPONSE);
    expect((await signIn(user.email, NEW_PASSWORD)).status).toBe(200);
  });

  describe("refuses with the generic 400 and keeps the password (CA04, RN03)", () => {
    it.each([
      ["a used token", { usedAt: new Date() }],
      ["an expired token", { expiresAt: new Date(Date.now() - 1000) }],
      ["an email_confirmation token", { purpose: "email_confirmation" as const }],
    ])("%s", async (_case, overrides) => {
      const user = await account();
      const token = await issueToken(user.id, overrides);

      const response = await reset(validBody(token));

      expect(response.status).toBe(400);
      expect(response.body).toEqual(INVALID_LINK);
      expect((await findUser(user.id))?.passwordHash).toBe(oldPasswordHash);
      expect(testApp.email.sent).toHaveLength(0);
    });

    it("an unknown token", async () => {
      const response = await reset(validBody(generateUserToken()));

      expect(response.status).toBe(400);
      expect(response.body).toEqual(INVALID_LINK);
    });

    it("the same token a second time", async () => {
      const user = await account();
      const token = await issueToken(user.id);
      await reset(validBody(token)).expect(200);

      const response = await reset({
        token,
        password: "Another#Pass9",
        passwordConfirmation: "Another#Pass9",
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual(INVALID_LINK);
      expect((await signIn(user.email, NEW_PASSWORD)).status).toBe(200);
    });
  });

  it("resets only once when two requests carry the same token (RN04)", async () => {
    const user = await account();
    const token = await issueToken(user.id);

    const responses = await Promise.all([reset(validBody(token)), reset(validBody(token))]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
    expect(testApp.email.sent).toHaveLength(1);
  });

  describe("answers 400 in the validation format and keeps the token unused (CA05)", () => {
    it.each([
      [
        "without password",
        { passwordConfirmation: NEW_PASSWORD },
        [{ field: "password", message: "Password is required." }],
      ],
      [
        "with an empty password",
        { password: "", passwordConfirmation: "" },
        [
          { field: "password", message: "Password is required." },
          { field: "passwordConfirmation", message: "Confirm your new password." },
        ],
      ],
      [
        "with a weak password",
        { password: "password1", passwordConfirmation: "password1" },
        [
          {
            field: "password",
            message: "Password must include an uppercase letter, a number and a symbol.",
          },
        ],
      ],
      [
        "with a short password",
        { password: "Ab1!", passwordConfirmation: "Ab1!" },
        [{ field: "password", message: "Password must be at least 8 characters." }],
      ],
      [
        "without confirmation",
        { password: NEW_PASSWORD },
        [{ field: "passwordConfirmation", message: "Confirm your new password." }],
      ],
      [
        "with a different confirmation",
        { password: NEW_PASSWORD, passwordConfirmation: `${NEW_PASSWORD}x` },
        [{ field: "passwordConfirmation", message: "Passwords don't match." }],
      ],
    ])("%s", async (_case, passwords, errors) => {
      const user = await account();
      const token = await issueToken(user.id);

      const response = await reset({ token, ...passwords });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ statusCode: 400, message: "Validation failed", errors });
      expect((await findToken(token))?.usedAt).toBeNull();
      expect((await findUser(user.id))?.passwordHash).toBe(oldPasswordHash);
    });

    it.each([
      ["without token", {}, "Token is required."],
      ["with an empty token", { token: "" }, "Token is required."],
      [
        "with a token over 128 characters",
        { token: "a".repeat(129) },
        "Token must be 128 characters or fewer.",
      ],
    ])("%s", async (_case, token, message) => {
      const response = await reset({
        ...token,
        password: NEW_PASSWORD,
        passwordConfirmation: NEW_PASSWORD,
      });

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

    it("logs auth.password_reset with the userId, the confirmation and the revoked sessions", async () => {
      const log = vi.spyOn(Logger.prototype, "log");
      const user = await account({ emailConfirmedAt: null });
      await testApp.app.get(CreateSession).execute(user.id);
      const token = await issueToken(user.id);

      await reset(validBody(token)).expect(200);

      const entries = log.mock.calls.map(([entry]) => entry as Record<string, unknown>);
      expect(entries).toContainEqual({
        msg: "auth.password_reset",
        userId: user.id,
        confirmedEmail: true,
        revokedSessions: 1,
      });
      const serialized = JSON.stringify(log.mock.calls);
      expect(serialized).not.toContain(token);
      expect(serialized).not.toContain(NEW_PASSWORD);
      expect(serialized).not.toContain(user.email);
    });

    it("logs revokedSessions 0 and confirmedEmail false for a confirmed account without session", async () => {
      const log = vi.spyOn(Logger.prototype, "log");
      const user = await account();
      const token = await issueToken(user.id);

      await reset(validBody(token)).expect(200);

      expect(log).toHaveBeenCalledWith({
        msg: "auth.password_reset",
        userId: user.id,
        confirmedEmail: false,
        revokedSessions: 0,
      });
    });

    it.each([
      ["unknown", () => Promise.resolve(generateUserToken())],
      [
        "expired",
        async () => {
          const user = await account();
          return issueToken(user.id, { expiresAt: new Date(Date.now() - 1000) });
        },
      ],
      [
        "used",
        async () => {
          const user = await account();
          return issueToken(user.id, { usedAt: new Date() });
        },
      ],
    ] as const)(
      "logs auth.password_reset_rejected with the %s reason and never the token",
      async (reason, arrange) => {
        const token = await arrange();
        const warn = vi.spyOn(Logger.prototype, "warn");

        await reset(validBody(token)).expect(400);

        expect(warn).toHaveBeenCalledWith({ msg: "auth.password_reset_rejected", reason });
        const serialized = JSON.stringify(warn.mock.calls);
        expect(serialized).not.toContain(token);
        expect(serialized).not.toContain(NEW_PASSWORD);
      },
    );
  });
});
