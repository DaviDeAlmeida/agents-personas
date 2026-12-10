import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { type CurrentUser, currentUserQueryOptions } from "../hooks/use-current-user";
import { ApiError } from "./api-client";
import { getSessionToken } from "./session-token";

/** Context of every route (`createRootRouteWithContext`), given by `createAppRouter`. */
export interface RouterContext {
  queryClient: QueryClient;
}

interface GuardOptions {
  context: RouterContext;
}

const HTTP_UNAUTHORIZED = 401;

/**
 * The account of the stored session: from the `["auth","me"]` cache when it is filled (no
 * request), otherwise from GET /api/v1/auth/me. Null without a session token. A 401 rejects with
 * the ApiError, after the API client removed the token.
 */
function currentUser(queryClient: QueryClient): CurrentUser | null | Promise<CurrentUser> {
  if (getSessionToken() === null) return null;
  const cached = queryClient.getQueryData(currentUserQueryOptions().queryKey);
  if (cached) return cached;
  return queryClient.query({ ...currentUserQueryOptions(), staleTime: "static" });
}

/**
 * `beforeLoad` of the private area (`/app`, 006-sign-in RN07): only a valid session gets in.
 * Without a token it goes to /auth/sign-in without calling the API (FA04); when /auth/me answers
 * 401 too (FA05). Both replace the history entry. Other errors reach the route's errorComponent.
 * Synchronous when the account is cached, so navigating inside /app shows no pending state.
 */
export function requireSession({ context }: GuardOptions): void | Promise<void> {
  const toSignIn = () => redirect({ to: "/auth/sign-in", replace: true });
  const user = currentUser(context.queryClient);
  if (user === null) throw toSignIn();
  if (!(user instanceof Promise)) return;
  return user.then(
    () => undefined,
    (error: unknown) => {
      if (error instanceof ApiError && error.status === HTTP_UNAUTHORIZED) throw toSignIn();
      throw error;
    },
  );
}

/**
 * `beforeLoad` of the public pages that a signed-in person must not see (006-sign-in RN08):
 * with a valid session, goes to /app, replacing the history entry. Without a token, with a 401 or
 * any other error, the page opens. Use it on the route of each such page, e.g.
 * `createFileRoute("/auth/sign-in")({ beforeLoad: redirectIfSignedIn, ... })`. It is not on the
 * /auth layout because some /auth pages (e.g. confirm-account) work with a session too.
 */
export function redirectIfSignedIn({ context }: GuardOptions): void | Promise<void> {
  const toApp = () => redirect({ to: "/app", replace: true });
  const user = currentUser(context.queryClient);
  if (user === null) return;
  if (!(user instanceof Promise)) throw toApp();
  return user.then(
    () => {
      throw toApp();
    },
    () => undefined,
  );
}
