import type { QueryClient } from "@tanstack/react-query";
import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

interface CreateAppRouterOptions {
  /** Shared with the QueryClientProvider: the route guards read the `["auth","me"]` cache. */
  queryClient: QueryClient;
  /** Injected by tests (memory history); the browser history is used when omitted. */
  history?: RouterHistory;
}

export function createAppRouter({ queryClient, history }: CreateAppRouterOptions) {
  return createRouter({ routeTree, history, context: { queryClient } });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module "@tanstack/react-router" {
  interface Register {
    router: AppRouter;
  }

  /** Navigation state: data passed between pages without putting it in the URL. */
  interface HistoryState {
    /** Email typed on /auth/sign-in, prefilled on /auth/resend-confirmation (010, RN06). */
    resendConfirmationEmail?: string;
  }
}
