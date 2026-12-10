import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { StrictMode } from "react";
import { App } from "../app";
import { createAppRouter } from "../router";

interface RenderAppOptions {
  /** Renders inside StrictMode, like main.tsx. */
  strict?: boolean;
}

/** Renders the whole APP at `path`, with a memory history and a QueryClient without retries. */
export function renderApp(path: string, { strict = false }: RenderAppOptions = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createAppRouter({ queryClient, history });
  const app = <App router={router} queryClient={queryClient} />;
  render(strict ? <StrictMode>{app}</StrictMode> : app);
  return { router, queryClient, history };
}

/** A JSON `Response`, for `fetch` mocks. */
export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
