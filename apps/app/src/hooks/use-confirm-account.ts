import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "../lib/api-client";
import type { SessionResponse } from "./use-start-session";

/**
 * POST /api/v1/auth/confirm-account. 200 with the new session; 400 for an invalid or expired link
 * (any 400 means the link does not work).
 */
export function useConfirmAccount() {
  return useMutation({
    mutationFn: (token: string) =>
      apiFetch<SessionResponse>("/auth/confirm-account", { method: "POST", body: { token } }),
  });
}
