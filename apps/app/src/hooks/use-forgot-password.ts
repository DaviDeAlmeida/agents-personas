import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "../lib/api-client";

export interface ForgotPasswordRequest {
  email: string;
}

export interface ForgotPasswordResponse {
  message: string;
}

/**
 * POST /api/v1/auth/forgot-password. Always 202 for a valid body, whether the email has an
 * account or not (008-forgot-password, RN02); 400 in the validation format.
 */
export function useForgotPassword() {
  return useMutation({
    mutationFn: (body: ForgotPasswordRequest) =>
      apiFetch<ForgotPasswordResponse>("/auth/forgot-password", { method: "POST", body }),
  });
}
