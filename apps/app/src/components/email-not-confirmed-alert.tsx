import { Alert, AlertDescription } from "@repo/ui/components/alert";
import type { Ref } from "react";
import { TextLink } from "./text-link";

interface EmailNotConfirmedAlertProps {
  ref?: Ref<HTMLDivElement>;
  /** Email typed on the sign-in form, prefilled on /auth/resend-confirmation. */
  email: string;
}

/**
 * Notice of /auth/sign-in when the API answers 403 "Email not confirmed" (006-sign-in, FA02).
 * Shown only to who typed the right password. Its link goes to /auth/resend-confirmation with the
 * typed email in the router's navigation state, never in the URL (010-resend-confirmation, RN06).
 */
export function EmailNotConfirmedAlert({ ref, email }: EmailNotConfirmedAlertProps) {
  return (
    <Alert ref={ref} tabIndex={-1} className="gap-2 border-pale-sky bg-alice-blue outline-none">
      <AlertDescription className="text-foreground">
        Confirm your email before signing in. Check your inbox for the confirmation link.
      </AlertDescription>
      <TextLink
        to="/auth/resend-confirmation"
        state={{ resendConfirmationEmail: email }}
        className="justify-self-start text-sm"
      >
        Resend confirmation email
      </TextLink>
    </Alert>
  );
}
