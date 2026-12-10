import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSessionToken, setSessionToken } from "../lib/session-token";
import { jsonResponse, renderApp } from "../test/render-app";

const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const SIGN_OUT_URL = "http://api.test/api/v1/auth/sign-out";

describe("Sign out in the /app header", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const consoleError = vi.spyOn(console, "error");

  beforeEach(() => {
    localStorage.clear();
    vi.stubEnv("VITE_API_URL", "http://api.test");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    consoleError.mockReset().mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  /** Signed in at /app, with POST /auth/sign-out answered by `signOutResponse`. */
  async function renderSignedIn(signOutResponse: () => Promise<Response>) {
    setSessionToken("valid-token");
    fetchMock.mockImplementation((input) =>
      input === SIGN_OUT_URL ? signOutResponse() : Promise.resolve(jsonResponse(200, USER)),
    );
    const rendered = renderApp("/app");
    await screen.findByRole("heading", { level: 1, name: "Home" });
    rendered.queryClient.setQueryData(["experts"], []);
    return rendered;
  }

  const signOutButton = () =>
    within(screen.getByRole("banner")).getByRole("button", { name: /sign(ing)? out/i });

  const signOutCalls = () => fetchMock.mock.calls.filter(([url]) => url === SIGN_OUT_URL);

  it("revokes the session with the Bearer token, then leaves for /auth/sign-in (CA04)", async () => {
    const { router, queryClient, history } = await renderSignedIn(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    );

    fireEvent.click(signOutButton());

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/auth/sign-in");
    });
    const [[, init]] = signOutCalls() as [[string, RequestInit]];
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer valid-token");
    expect(getSessionToken()).toBeNull();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(history.length).toBe(1);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each([
    ["the API answers 401", () => Promise.resolve(jsonResponse(401, { statusCode: 401 }))],
    ["the API answers 500", () => Promise.resolve(jsonResponse(500, { statusCode: 500 }))],
    ["the network fails", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("still signs out locally when %s (CA05)", async (_case, signOutResponse) => {
    const { router, queryClient } = await renderSignedIn(signOutResponse);

    fireEvent.click(signOutButton());

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/auth/sign-in");
    });
    expect(getSessionToken()).toBeNull();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it("logs the error to the console when the API fails (FA02)", async () => {
    const { router } = await renderSignedIn(() =>
      Promise.resolve(jsonResponse(500, { statusCode: 500 })),
    );

    fireEvent.click(signOutButton());

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/auth/sign-in");
    });
    expect(consoleError).toHaveBeenCalledOnce();
  });

  it("is disabled and busy while the request is in flight, and sends it once (RN04, CA07)", async () => {
    await renderSignedIn(() => new Promise<Response>(() => undefined));

    fireEvent.click(signOutButton());
    fireEvent.click(signOutButton());

    const button = await within(screen.getByRole("banner")).findByRole("button", {
      name: "Signing out…",
    });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    expect(signOutCalls()).toHaveLength(1);
  });
});
