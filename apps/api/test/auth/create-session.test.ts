import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { CreateSession } from "../../src/modules/auth/application/create-session.use-case.js";
import { sessions } from "../../src/modules/shared/infrastructure/database/schema.js";
import { createAccount, createTestApp, type TestApp } from "../support/test-app.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

describe("CreateSession", () => {
  let testApp: TestApp;
  let createSession: CreateSession;

  beforeAll(async () => {
    testApp = await createTestApp();
    createSession = testApp.app.get(CreateSession);
  });

  afterAll(async () => {
    await testApp.close();
  });

  it("stores only the SHA-256 hash of the returned token, valid for 7 days", async () => {
    const account = await createAccount(testApp.database);

    const { token } = await createSession.execute(account.id);

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const rows = await testApp.database.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, account.id));
    expect(rows).toHaveLength(1);
    const [session] = rows;
    expect(session?.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(session?.tokenHash).not.toContain(token);
    expect(session?.revokedAt).toBeNull();
    expect(session && session.expiresAt.getTime() - session.createdAt.getTime()).toBe(
      SEVEN_DAYS_MS,
    );
  });

  it("does not store the plain token anywhere in the sessions table", async () => {
    const account = await createAccount(testApp.database);

    const { token } = await createSession.execute(account.id);

    const { rows } = await testApp.database.client.query(
      "SELECT 1 FROM sessions WHERE sessions::text LIKE '%' || $1 || '%'",
      [token],
    );
    expect(rows).toHaveLength(0);
  });

  it("revokes the open session when a new one is created, leaving exactly one open", async () => {
    const account = await createAccount(testApp.database);

    const first = await createSession.execute(account.id);
    const second = await createSession.execute(account.id);

    expect(second.token).not.toBe(first.token);
    const rows = await testApp.database.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, account.id));
    expect(rows).toHaveLength(2);
    expect(rows.filter((row) => row.revokedAt === null)).toHaveLength(1);
  });

  it("never leaves two open sessions when called concurrently for the same account", async () => {
    const account = await createAccount(testApp.database);

    await Promise.allSettled([
      createSession.execute(account.id),
      createSession.execute(account.id),
      createSession.execute(account.id),
    ]);

    const rows = await testApp.database.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, account.id));
    expect(rows.filter((row) => row.revokedAt === null)).toHaveLength(1);
  });
});
