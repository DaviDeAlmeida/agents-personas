import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "./lib/api-client";
import { getSessionToken, setSessionToken } from "./lib/session-token";
import { jsonResponse, renderApp } from "./test/render-app";

const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const UNAUTHORIZED = { statusCode: 401, message: "Unauthorized" };

describe("App routing", () => {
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

  /** A stored session that GET /auth/me accepts. */
  function signedIn() {
    setSessionToken("valid-token");
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(200, USER)));
  }

  const meCalls = () =>
    fetchMock.mock.calls.filter(
      ([url]) => typeof url === "string" && url.endsWith("/api/v1/auth/me"),
    );

  it("redirects / to /app and shows the Home page inside the app layout", async () => {
    signedIn();
    const { router } = renderApp("/");

    const heading = await screen.findByRole("heading", { level: 1, name: "Home" });
    expect(router.state.location.pathname).toBe("/app");
    expect(screen.getByRole("main")).toContainElement(heading);
    expect(within(screen.getByRole("banner")).getByText("Agents Personas")).toBeInTheDocument();
  });

  it("shows Page not found for an unknown route, with a link back to the Home page", async () => {
    signedIn();
    const { router } = renderApp("/foo");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Go to home" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
  });

  describe("protection of /app/* (CA07)", () => {
    it("goes to /auth/sign-in without calling the API when there is no session token (FA04)", async () => {
      const { router } = renderApp("/app");

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/auth/sign-in");
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(screen.queryByRole("heading", { name: "Home" })).not.toBeInTheDocument();
    });

    it("goes to /auth/sign-in and removes the token when /auth/me answers 401 (FA05)", async () => {
      setSessionToken("revoked-token");
      fetchMock.mockResolvedValue(jsonResponse(401, UNAUTHORIZED));
      const { router } = renderApp("/app");

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/auth/sign-in");
      });
      expect(getSessionToken()).toBeNull();
      expect(screen.queryByRole("heading", { name: "Home" })).not.toBeInTheDocument();
    });

    it("replaces the history entry: back does not return to /app", async () => {
      const { router, history } = renderApp("/app");

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/auth/sign-in");
      });
      expect(history.length).toBe(1);
    });

    it("shows Loading… without the private content while /auth/me answers", async () => {
      setSessionToken("valid-token");
      fetchMock.mockReturnValue(new Promise<Response>(() => undefined));
      renderApp("/app");

      expect(await screen.findByRole("status")).toHaveTextContent("Loading…");
      expect(screen.queryByRole("heading", { name: "Home" })).not.toBeInTheDocument();
      expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    });

    it("checks the session once: navigating inside /app uses the cached account", async () => {
      signedIn();
      const { router } = renderApp("/app");
      await screen.findByRole("heading", { level: 1, name: "Home" });

      await act(() => router.navigate({ to: "/auth/confirm-account" }));
      await act(() => router.navigate({ to: "/app" }));

      expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
      expect(meCalls()).toHaveLength(1);
    });

    it("goes to /auth/sign-in when a private request answers 401 inside /app (FA06)", async () => {
      signedIn();
      const { router, queryClient } = renderApp("/app");
      await screen.findByRole("heading", { level: 1, name: "Home" });
      fetchMock.mockResolvedValue(jsonResponse(401, UNAUTHORIZED));

      await act(() => apiFetch("/experts").catch(() => undefined));

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/auth/sign-in");
      });
      expect(getSessionToken()).toBeNull();
      expect(queryClient.getQueryData(["auth", "me"])).toBeUndefined();
    });

    it("shows a general error with Try again when /auth/me fails", async () => {
      setSessionToken("valid-token");
      fetchMock.mockResolvedValueOnce(jsonResponse(500, { statusCode: 500 }));
      renderApp("/app");

      expect(await screen.findByText("Something went wrong. Please try again.")).toBeVisible();
      expect(screen.queryByRole("heading", { name: "Home" })).not.toBeInTheDocument();

      fetchMock.mockResolvedValue(jsonResponse(200, USER));
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));

      expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
      expect(getSessionToken()).toBe("valid-token");
    });
  });
});
