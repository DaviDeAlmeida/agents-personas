import { Alert, AlertDescription } from "@repo/ui/components/alert";
import type { Ref } from "react";

interface EmailNotConfirmedAlertProps {
  ref?: Ref<HTMLDivElement>;
}

/**
 * Notice of /auth/sign-in when the API answers 403 "Email not confirmed" (006-sign-in, FA02).
 * Shown only to who typed the right password. The "Resend confirmation email" link of
 * 010-resend-confirmation goes inside this alert, below the text.
 */
export function EmailNotConfirmedAlert({ ref }: EmailNotConfirmedAlertProps) {
  return (
    <Alert ref={ref} tabIndex={-1} className="border-pale-sky bg-alice-blue outline-none">
      <AlertDescription className="text-foreground">
        Confirm your email before signing in. Check your inbox for the confirmation link.
      </AlertDescription>
    </Alert>
  );
}
