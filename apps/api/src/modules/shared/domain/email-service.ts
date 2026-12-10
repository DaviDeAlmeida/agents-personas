/** A transactional email. The sender is always EMAIL_FROM, so it is not part of the message. */
export interface EmailMessage {
  /** A single recipient address. */
  to: string;
  /** en-US subject line. */
  subject: string;
  /** HTML body, built with the base email layout. */
  html: string;
  /** Plain-text version of the same content. */
  text: string;
  /** Template name in kebab-case (e.g. `account-confirmation`), used in logs and metrics. */
  template: string;
}

export type EmailResult = { ok: true; messageId: string } | { ok: false; error: string };

/**
 * The only way a module sends email. The active provider (Mailtrap sandbox outside production,
 * Resend in production) is an infrastructure detail.
 *
 * `send` never throws because of a provider failure: it resolves to `{ ok: false, error }`.
 */
export abstract class EmailService {
  abstract send(message: EmailMessage): Promise<EmailResult>;
}
