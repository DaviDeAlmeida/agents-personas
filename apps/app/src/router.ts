import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

interface CreateAppRouterOptions {
  /** Injected by tests (memory history); the browser history is used when omitted. */
  history?: RouterHistory;
}

export function createAppRouter({ history }: CreateAppRouterOptions = {}) {
  return createRouter({ routeTree, history });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module "@tanstack/react-router" {
  interface Register {
    router: AppRouter;
  }
}
