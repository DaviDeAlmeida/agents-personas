import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useRef } from "react";
import { ApiError, apiFetch } from "../lib/api-client";
import { clearSessionToken } from "../lib/session-token";

const HTTP_UNAUTHORIZED = 401;

/**
 * Sign out (007-sign-out): POST /api/v1/auth/sign-out revokes the session on the API, then,
 * whatever the answer (204, 401, 5xx or a network failure), removes the session token, clears the
 * whole TanStack Query cache and goes to /auth/sign-in, replacing the history entry (RN03).
 * Failures other than 401 are logged to the console (FA02). `signOut` sends a single request even
 * when called again before the first one ends, e.g. on a double click (RN04).
 */
export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const inFlight = useRef(false);

  const { mutate, isPending } = useMutation({
    mutationFn: () => apiFetch<undefined>("/auth/sign-out", { method: "POST" }),
    // On the hook, not on `mutate`: clearing the cache also removes this mutation.
    onError: (error) => {
      if (!(error instanceof ApiError && error.status === HTTP_UNAUTHORIZED)) {
        console.error("Sign out failed on the API; signed out locally.", error);
      }
    },
    onSettled: async () => {
      clearSessionToken();
      queryClient.clear();
      await navigate({ to: "/auth/sign-in", replace: true });
    },
  });

  const signOut = useCallback(() => {
    if (inFlight.current) return;
    inFlight.current = true;
    mutate();
  }, [mutate]);

  return { signOut, isPending };
}
