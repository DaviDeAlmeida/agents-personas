import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api-client";
import { getSessionToken } from "../lib/session-token";

/** Account of the current session, as returned by GET /api/v1/auth/me. */
export interface CurrentUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export const CURRENT_USER_QUERY_KEY = ["auth", "me"] as const;

/** GET /api/v1/auth/me under the `["auth","me"]` key; shared by the hook and the route guards. */
export function currentUserQueryOptions() {
  return queryOptions({
    queryKey: CURRENT_USER_QUERY_KEY,
    queryFn: () => apiFetch<CurrentUser>("/auth/me"),
  });
}

/** The account of the current session. Disabled (no request) when there is no session token. */
export function useCurrentUser() {
  return useQuery({ ...currentUserQueryOptions(), enabled: getSessionToken() !== null });
}
