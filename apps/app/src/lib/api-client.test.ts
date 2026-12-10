import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch, onUnauthorized } from "./api-client";
import { getSessionToken, setSessionToken } from "./session-token";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("apiFetch", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    vi.stubEnv("VITE_API_URL", "http://api.test");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function lastRequest() {
    const [url, init] = fetchMock.mock.calls.at(-1) ?? [];
    return { url, headers: new Headers(init?.headers), init };
  }

  it("calls VITE_API_URL + /api/v1 and parses the JSON body", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { message: "Hello World" }));

    const body = await apiFetch<{ message: string }>("/auth/me");

    expect(body).toEqual({ message: "Hello World" });
    expect(lastRequest().url).toBe("http://api.test/api/v1/auth/me");
  });

  it("sends Authorization: Bearer <token> when there is a session token", async () => {
    setSessionToken("abc123");
    fetchMock.mockResolvedValue(jsonResponse(200, {}));

    await apiFetch("/auth/me");

    expect(lastRequest().headers.get("Authorization")).toBe("Bearer abc123");
  });

  it("sends no Authorization header when there is no session token", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));

    await apiFetch("/auth/me");

    expect(lastRequest().headers.has("Authorization")).toBe(false);
  });

  it("sends a JSON body with the JSON content type", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));

    await apiFetch("/auth/sign-in", { method: "POST", body: { email: "ada@example.com" } });

    const { headers, init } = lastRequest();
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ email: "ada@example.com" }));
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("removes the session token on 401 and rejects with the status and body", async () => {
    setSessionToken("expired-token");
    const unauthorized = { statusCode: 401, message: "Unauthorized" };
    fetchMock.mockResolvedValue(jsonResponse(401, unauthorized));

    const error = await apiFetch("/auth/me").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, body: unauthorized });
    expect(getSessionToken()).toBeNull();
  });

  it("tells the onUnauthorized listeners after removing the token, until they unsubscribe", async () => {
    setSessionToken("revoked-token");
    fetchMock.mockImplementation(() =>
      Promise.resolve(jsonResponse(401, { statusCode: 401, message: "Unauthorized" })),
    );
    const tokenWhenCalled: (string | null)[] = [];
    const unsubscribe = onUnauthorized(() => {
      tokenWhenCalled.push(getSessionToken());
    });

    await apiFetch("/auth/me").catch(() => undefined);
    unsubscribe();
    await apiFetch("/auth/me").catch(() => undefined);

    expect(tokenWhenCalled).toEqual([null]);
  });

  it("keeps the session token on other errors and rejects with the status and body", async () => {
    setSessionToken("valid-token");
    fetchMock.mockResolvedValue(jsonResponse(500, { statusCode: 500 }));

    const error = await apiFetch("/auth/me").catch((caught: unknown) => caught);

    expect(error).toMatchObject({ status: 500, body: { statusCode: 500 } });
    expect(getSessionToken()).toBe("valid-token");
  });

  it("resolves to undefined on 204 No Content", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(apiFetch("/auth/sign-out", { method: "POST" })).resolves.toBeUndefined();
  });
});
