import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "../lib/api-client";

export interface ResendConfirmationResponse {
  message: string;
}

/**
 * POST /api/v1/auth/resend-confirmation. Always 202 for a valid body, whatever the state of the
 * account (010-resend-confirmation, RN02); 400 in the validation format.
 */
export function useResendConfirmation() {
  return useMutation({
    mutationFn: (email: string) =>
      apiFetch<ResendConfirmationResponse>("/auth/resend-confirmation", {
        method: "POST",
        body: { email },
      }),
  });
}
