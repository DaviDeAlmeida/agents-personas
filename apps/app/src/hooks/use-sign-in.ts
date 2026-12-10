import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "../lib/api-client";
import type { SessionResponse } from "./use-start-session";

export interface SignInRequest {
  email: string;
  password: string;
}

/**
 * POST /api/v1/auth/sign-in. 200 with the new session; 401 for an email without an account or a
 * wrong password; 403 for an unconfirmed account; 400 in the validation format.
 */
export function useSignIn() {
  return useMutation({
    mutationFn: (body: SignInRequest) =>
      apiFetch<SessionResponse>("/auth/sign-in", { method: "POST", body }),
  });
}
