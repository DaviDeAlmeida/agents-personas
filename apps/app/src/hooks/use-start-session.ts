import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { setSessionToken } from "../lib/session-token";
import { CURRENT_USER_QUERY_KEY, type CurrentUser } from "./use-current-user";

/** Body of the API endpoints that open a session (confirm-account, sign-in). */
export interface SessionResponse {
  sessionToken: string;
  user: CurrentUser;
}

/**
 * Starts the session returned by the API: stores the token (replacing any previous one), puts the
 * account in the `useCurrentUser` cache and goes to /app, replacing the current history entry so
 * the page that opened the session (e.g. a link with a token) is not kept in "back".
 */
export function useStartSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useCallback(
    async ({ sessionToken, user }: SessionResponse) => {
      setSessionToken(sessionToken);
      queryClient.setQueryData<CurrentUser>(CURRENT_USER_QUERY_KEY, user);
      await navigate({ to: "/app", replace: true });
    },
    [navigate, queryClient],
  );
}
