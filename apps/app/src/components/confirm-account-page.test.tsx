import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../app";
import { CURRENT_USER_QUERY_KEY } from "../hooks/use-current-user";
import { createAppRouter } from "../router";

const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const SESSION = { sessionToken: "new-session-token", user: USER };
const INVALID_LINK = { statusCode: 400, message: "Invalid or expired link" };

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Renders the app at `url` inside StrictMode, like main.tsx (RN06). */
function renderAt(url: string) {
  const history = createMemoryHistory({ initialEntries: [url] });
  const router = createAppRouter({ history });
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
  return { history, router, queryClient };
}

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
