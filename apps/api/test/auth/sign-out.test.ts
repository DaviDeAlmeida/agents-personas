import { eq } from "drizzle-orm";
import request from "supertest";
import { CreateSession } from "../../src/modules/auth/application/create-session.use-case.js";
import { sessions } from "../../src/modules/shared/infrastructure/database/schema.js";
import { createAccount, createTestApp, type TestApp } from "../support/test-app.js";

const UNAUTHORIZED = { statusCode: 401, message: "Unauthorized" };

describe("POST /api/v1/auth/sign-out", () => {
  let testApp: TestApp;
  let createSession: CreateSession;

  beforeAll(async () => {
    testApp = await createTestApp();
    createSession = testApp.app.get(CreateSession);
  });

  afterAll(async () => {
    await testApp.close();
  });

  const signOut = (token?: string) => {
    const req = request(testApp.app.getHttpServer()).post("/api/v1/auth/sign-out");
    return token === undefined ? req : req.set("Authorization", `Bearer ${token}`);
  };

  const getMe = (token: string) =>
    request(testApp.app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

  const revokedAtOf = async (sessionId: string) => {
    const [session] = await testApp.database.db
      .select({ revokedAt: sessions.revokedAt })
      .from(sessions)
      .where(eq(sessions.id, sessionId));
    return session?.revokedAt;
  };

  it("revokes the session of the token, answers 204 and the token stops working (CA01)", async () => {
    const account = await createAccount(testApp.database);
    const { token, sessionId } = await createSession.execute(account.id);

    const response = await signOut(token);

    expect(response.status).toBe(204);
    expect(response.text).toBe("");
    expect(await revokedAtOf(sessionId)).toBeInstanceOf(Date);
    const me = await getMe(token);
    expect(me.status).toBe(401);
    expect(me.body).toEqual(UNAUTHORIZED);
  });

  it("answers 401 without a token (CA02)", async () => {
    const response = await signOut();

    expect(response.status).toBe(401);
    expect(response.body).toEqual(UNAUTHORIZED);
  });

  it("answers 401 with a token that was already signed out (CA02)", async () => {
    const account = await createAccount(testApp.database);
    const { token, sessionId } = await createSession.execute(account.id);
    await signOut(token).expect(204);
    const firstRevokedAt = await revokedAtOf(sessionId);

    const response = await signOut(token);

    expect(response.status).toBe(401);
    expect(response.body).toEqual(UNAUTHORIZED);
    expect(await revokedAtOf(sessionId)).toEqual(firstRevokedAt);
  });

  it("answers 401 with a session replaced by a newer sign-in", async () => {
    const account = await createAccount(testApp.database);
    const replaced = await createSession.execute(account.id);
    const current = await createSession.execute(account.id);

    const response = await signOut(replaced.token);

    expect(response.status).toBe(401);
    expect((await getMe(current.token)).status).toBe(200);
  });

  it("keeps the session of another account valid (CA03)", async () => {
    const leaving = await createAccount(testApp.database);
    const staying = await createAccount(testApp.database);
    const leavingSession = await createSession.execute(leaving.id);
    const stayingSession = await createSession.execute(staying.id);

    await signOut(leavingSession.token).expect(204);

    expect(await revokedAtOf(stayingSession.sessionId)).toBeNull();
    expect((await getMe(stayingSession.token)).status).toBe(200);
  });
});
