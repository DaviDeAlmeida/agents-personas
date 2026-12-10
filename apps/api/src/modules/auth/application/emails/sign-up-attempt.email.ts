import type { EmailMessage } from "../../../shared/domain/email-service.js";
import { renderEmailLayout } from "../../../shared/infrastructure/email/email-layout.js";

export interface SignUpAttemptEmailInput {
  to: string;
  firstName: string;
}

/**
 * `sign-up-attempt`: tells the owner of a confirmed account that someone tried to sign up with
 * their email (FA01). No links with tokens.
 */
export function signUpAttemptEmail({ to, firstName }: SignUpAttemptEmailInput): EmailMessage {
  const { html, text } = renderEmailLayout({
    heading: "Someone tried to sign up with your email",
    paragraphs: [
      `Hi ${firstName},`,
      "Someone tried to create an Agents Personas account with this email address. You already have an account, so nothing was changed.",
      "To use your account, sign in as usual. If you don't remember your password, you can reset it from the sign-in page.",
    ],
    footer: "If this wasn't you, no action is needed.",
  });
  return {
    to,
    subject: "Someone tried to sign up with your email",
    html,
    text,
    template: "sign-up-attempt",
  };
}
