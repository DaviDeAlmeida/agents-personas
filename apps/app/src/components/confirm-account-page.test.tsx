import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CURRENT_USER_QUERY_KEY } from "../hooks/use-current-user";
import { jsonResponse, renderApp } from "../test/render-app";

const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const SESSION = { sessionToken: "new-session-token", user: USER };
const INVALID_LINK = { statusCode: 400, message: "Invalid or expired link" };

/** Renders the app at `url` inside StrictMode, like main.tsx (RN06). */
const renderAt = (url: string) => renderApp(url, { strict: true });

const heading = (name: string) => screen.findByRole("heading", { level: 1, name });

describe("/auth/confirm-account", () => {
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

  it("shows the confirming state with a progress indicator while the API answers", async () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));
    renderAt("/auth/confirm-account?token=abc");

    expect(await heading("Confirming your account…")).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(document.title).toBe("Confirm your account · Agents Personas");
    expect(within(screen.getByRole("main")).getByText("Agents Personas")).toBeInTheDocument();
  });

  it("confirms once, stores the session, fills the user cache and replaces the URL with /app (CA06)", async () => {
    localStorage.setItem("sessionToken", "old-session-token");
    fetchMock.mockResolvedValue(jsonResponse(200, SESSION));
    const { history, queryClient } = renderAt("/auth/confirm-account?token=abc");

    expect(await heading("Home")).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://api.test/api/v1/auth/confirm-account");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ token: "abc" });

    expect(localStorage.getItem("sessionToken")).toBe("new-session-token");
    expect(queryClient.getQueryData(CURRENT_USER_QUERY_KEY)).toEqual(USER);
    expect(history.location.pathname).toBe("/app");
    expect(history.length).toBe(1);
  });

  it("sends a token made only of digits as a string", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, SESSION));
    renderAt("/auth/confirm-account?token=12345");

    expect(await heading("Home")).toBeInTheDocument();
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(JSON.parse(init?.body as string)).toEqual({ token: "12345" });
  });

  it("shows the invalid link state when the API refuses the token (CA07)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(400, INVALID_LINK));
    renderAt("/auth/confirm-account?token=abc");

    const title = await heading("This link is invalid or has expired.");
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
    await waitFor(() => {
      expect(title).toHaveFocus();
    });
    expect(title.closest("[aria-live='polite']")).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows the invalid link state without calling the API when the URL has no token (FA01)", async () => {
    renderAt("/auth/confirm-account");

    expect(await heading("This link is invalid or has expired.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an account" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("links the invalid link state to /auth/resend-confirmation, before Create an account (010 CA06)", async () => {
    const { router } = renderAt("/auth/confirm-account");
    await heading("This link is invalid or has expired.");

    const links = screen.getAllByRole("link").map((link) => link.textContent);
    expect(links).toContain("Request a new link");
    expect(links.indexOf("Request a new link")).toBeLessThan(links.indexOf("Create an account"));

    fireEvent.click(screen.getByRole("link", { name: "Request a new link" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Resend confirmation email" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/auth/resend-confirmation");
  });

  it.each([
    ["a server error", () => Promise.resolve(jsonResponse(500, { statusCode: 500 }))],
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("shows the general error on %s, and Try again repeats the call (FA04)", async (_, failure) => {
    fetchMock.mockImplementationOnce(failure);
    fetchMock.mockResolvedValueOnce(jsonResponse(200, SESSION));
    const { history } = renderAt("/auth/confirm-account?token=abc");

    const title = await heading("Something went wrong.");
    expect(screen.getByText("Please try again.")).toBeInTheDocument();
    await waitFor(() => {
      expect(title).toHaveFocus();
    });

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await heading("Home")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("sessionToken")).toBe("new-session-token");
    expect(history.location.pathname).toBe("/app");
  });
});
