import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { onUnauthorized } from "../lib/api-client";
import { CURRENT_USER_QUERY_KEY } from "./use-current-user";

/**
 * While mounted (the /app layout), a 401 from any API request (the session was revoked, e.g. by a
 * sign-in on another device, or expired) forgets the cached account and goes to /auth/sign-in,
 * replacing the history entry (006-sign-in, FA06). The API client already removed the token.
 */
export function useLeaveOnUnauthorized(): void {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(
    () =>
      onUnauthorized(() => {
        queryClient.removeQueries({ queryKey: CURRENT_USER_QUERY_KEY });
        void navigate({ to: "/auth/sign-in", replace: true });
      }),
    [navigate, queryClient],
  );
}
