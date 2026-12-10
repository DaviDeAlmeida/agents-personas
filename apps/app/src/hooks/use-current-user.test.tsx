import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setSessionToken } from "../lib/session-token";
import { useCurrentUser } from "./use-current-user";

const ADA = { id: "u-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

function renderUseCurrentUser() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCurrentUser(), { wrapper });
}

describe("useCurrentUser", () => {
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

  it("does not call the API when there is no session token", () => {
    const { result } = renderUseCurrentUser();

    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.data).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads the account from GET /auth/me when there is a session token", async () => {
    setSessionToken("abc123");
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(ADA), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const { result } = renderUseCurrentUser();

    await waitFor(() => {
      expect(result.current.data).toEqual(ADA);
    });
    const [url] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://api.test/api/v1/auth/me");
  });
});
