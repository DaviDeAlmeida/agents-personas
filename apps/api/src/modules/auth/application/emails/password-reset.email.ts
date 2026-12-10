import type { EmailMessage } from "../../../shared/domain/email-service.js";
import { renderEmailLayout } from "../../../shared/infrastructure/email/email-layout.js";

export interface PasswordResetEmailInput {
  to: string;
  firstName: string;
  /** `APP_URL/auth/reset-password?token=<token>` (008-forgot-password, RN06). */
  resetUrl: string;
}

/** `password-reset`: the link to the page that sets a new password, valid for 1 hour. */
export function passwordResetEmail({
  to,
  firstName,
  resetUrl,
}: PasswordResetEmailInput): EmailMessage {
  const { html, text } = renderEmailLayout({
    heading: "Reset your password",
    paragraphs: [
      `Hi ${firstName},`,
      "We received a request to reset the password of your Agents Personas account. Choose a new password with the button below.",
      "This link expires in 1 hour.",
    ],
    action: { label: "Reset password", url: resetUrl },
    footer: "If you didn't request this, you can ignore this email. Your password won't change.",
  });
  return {
    to,
    subject: "Reset your Agents Personas password",
    html,
    text,
    template: "password-reset",
  };
}
