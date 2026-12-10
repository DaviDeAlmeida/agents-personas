import type { EmailMessage } from "../../domain/email-service.js";

export type EmailProviderName = "mailtrap" | "resend";

export interface OutgoingEmail extends EmailMessage {
  /** Sender in the `Name <email>` or `email` format (EMAIL_FROM). */
  from: string;
}

/**
 * Internal port of the email infrastructure: a thin adapter over one provider SDK.
 * `send` resolves to the provider message id and throws on any failure; the EmailService
 * turns failures into results, logs and spans.
 */
export interface EmailProvider {
  readonly name: EmailProviderName;
  send(email: OutgoingEmail): Promise<string>;
}
