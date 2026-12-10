import type { EmailMessage } from "../../../shared/domain/email-service.js";
import { renderEmailLayout } from "../../../shared/infrastructure/email/email-layout.js";

export interface AccountConfirmationEmailInput {
  to: string;
  firstName: string;
  /** `APP_URL/auth/confirm-account?token=<token>` (RN09). */
  confirmationUrl: string;
}

/** `account-confirmation`: the link that confirms a new account, valid for 24 hours. */
export function accountConfirmationEmail({
  to,
  firstName,
  confirmationUrl,
}: AccountConfirmationEmailInput): EmailMessage {
  const { html, text } = renderEmailLayout({
    heading: "Confirm your account",
    paragraphs: [
      `Hi ${firstName},`,
      "Thanks for signing up for Agents Personas. Confirm your email address to activate your account.",
      "This link expires in 24 hours.",
    ],
    action: { label: "Confirm account", url: confirmationUrl },
    footer: "If you didn't create an account, you can ignore this email.",
  });
  return {
    to,
    subject: "Confirm your Agents Personas account",
    html,
    text,
    template: "account-confirmation",
  };
}
