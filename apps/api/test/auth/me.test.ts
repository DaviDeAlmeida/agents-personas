import { eq, sql } from "drizzle-orm";
import request from "supertest";
import { CreateSession } from "../../src/modules/auth/application/create-session.use-case.js";
import { sessions } from "../../src/modules/shared/infrastructure/database/schema.js";
import { createAccount, createTestApp, type TestApp } from "../support/test-app.js";

const UNAUTHORIZED = { statusCode: 401, message: "Unauthorized" };

describe("GET /api/v1/auth/me", () => {
  let testApp: TestApp;
  let createSession: CreateSession;

  beforeAll(async () => {
    testApp = await createTestApp();
    createSession = testApp.app.get(CreateSession);
  });

  afterAll(async () => {
    await testApp.close();
  });

  const getMe = (authorization?: string) => {
    const req = request(testApp.app.getHttpServer()).get("/api/v1/auth/me");
    return authorization === undefined ? req : req.set("Authorization", authorization);
  };

  it("returns the account of a valid session, without password or session data", async () => {
    const account = await createAccount(testApp.database, {
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace@example.com",
    });
    const { token } = await createSession.execute(account.id);

    const response = await getMe(`Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: account.id,
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace@example.com",
    });
  });

  it("rejects the previous token once a new session is created for the account", async () => {
    const account = await createAccount(testApp.database);
    const first = await createSession.execute(account.id);
    const second = await createSession.execute(account.id);

    const firstResponse = await getMe(`Bearer ${first.token}`);
    const secondResponse = await getMe(`Bearer ${second.token}`);

    expect(firstResponse.status).toBe(401);
    expect(firstResponse.body).toEqual(UNAUTHORIZED);
    expect(secondResponse.status).toBe(200);
  });

  describe("answers 401 with the generic body", () => {
    it("without an Authorization header", async () => {
      const response = await getMe();

      expect(response.status).toBe(401);
      expect(response.body).toEqual(UNAUTHORIZED);
    });

    it.each(["Basic dXNlcjpwYXNz", "Bearer", "Bearer ", "bearer", "Token abc"])(
      "with a malformed header (%s)",
      async (header) => {
        const response = await getMe(header);

        expect(response.status).toBe(401);
        expect(response.body).toEqual(UNAUTHORIZED);
      },
    );

    it("with a token that has no session", async () => {
      const response = await getMe("Bearer not-a-real-token");

      expect(response.status).toBe(401);
      expect(response.body).toEqual(UNAUTHORIZED);
    });

    it("with a revoked session", async () => {
      const account = await createAccount(testApp.database);
      const { token, sessionId } = await createSession.execute(account.id);
      await testApp.database.db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.id, sessionId));

      const response = await getMe(`Bearer ${token}`);

      expect(response.status).toBe(401);
      expect(response.body).toEqual(UNAUTHORIZED);
    });

    it("with an expired session", async () => {
      const account = await createAccount(testApp.database);
      const { token, sessionId } = await createSession.execute(account.id);
      await testApp.database.db
        .update(sessions)
        .set({ expiresAt: sql`now() - interval '1 second'` })
        .where(eq(sessions.id, sessionId));

      const response = await getMe(`Bearer ${token}`);

      expect(response.status).toBe(401);
      expect(response.body).toEqual(UNAUTHORIZED);
    });
  });
});

describe("GET /api/v1 (public)", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.close();
  });

  it("answers 200 without a token", async () => {
    const response = await request(testApp.app.getHttpServer()).get("/api/v1");

    expect(response.status).toBe(200);
  });

  it("answers 200 with an invalid token", async () => {
    const response = await request(testApp.app.getHttpServer())
      .get("/api/v1")
      .set("Authorization", "Bearer not-a-real-token");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: "Hello World" });
  });
});
