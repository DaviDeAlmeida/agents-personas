import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "../lib/api-client";

export interface ResetPasswordRequest {
  token: string;
  password: string;
  passwordConfirmation: string;
}

export interface ResetPasswordResponse {
  message: string;
}

/**
 * POST /api/v1/auth/reset-password. 200 when the password was reset; 400 "Invalid or expired
 * link" when the token does not work, or 400 in the validation format (009-reset-password).
 */
export function useResetPassword() {
  return useMutation({
    mutationFn: (body: ResetPasswordRequest) =>
      apiFetch<ResetPasswordResponse>("/auth/reset-password", { method: "POST", body }),
  });
}
