import type { EmailMessage } from "../../../shared/domain/email-service.js";
import { renderEmailLayout } from "../../../shared/infrastructure/email/email-layout.js";
import { formatUtcDateTime } from "./new-session.email.js";

export interface PasswordChangedEmailInput {
  to: string;
  firstName: string;
  changedAt: Date;
}

/**
 * `password-changed` (009-reset-password): tells the owner that their password was reset and that
 * every session was signed out. No links with tokens.
 */
export function passwordChangedEmail({
  to,
  firstName,
  changedAt,
}: PasswordChangedEmailInput): EmailMessage {
  const { html, text } = renderEmailLayout({
    heading: "Your password was changed",
    paragraphs: [
      `Hi ${firstName},`,
      `The password of your Agents Personas account was changed on ${formatUtcDateTime(changedAt)}.`,
      "All your sessions were signed out. Sign in again with your new password.",
    ],
    footer:
      "If you didn't make this change, reset your password again from the sign-in page right away.",
  });
  return {
    to,
    subject: "Your Agents Personas password was changed",
    html,
    text,
    template: "password-changed",
  };
}
