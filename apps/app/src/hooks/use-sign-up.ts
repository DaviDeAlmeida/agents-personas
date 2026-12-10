import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "../lib/api-client";

export interface SignUpRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface SignUpResponse {
  message: string;
}

/** POST /api/v1/auth/sign-up. Always 202 for a valid body; 400 in the validation format (RN10). */
export function useSignUp() {
  return useMutation({
    mutationFn: (body: SignUpRequest) =>
      apiFetch<SignUpResponse>("/auth/sign-up", { method: "POST", body }),
  });
}
