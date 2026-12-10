import { Resend } from "resend";
import type { EmailProvider, OutgoingEmail } from "./email-provider.js";

/** The slice of the Resend SDK this adapter uses. */
export interface ResendClient {
  emails: {
    send(payload: {
      from: string;
      to: string;
      subject: string;
      html: string;
      text: string;
    }): Promise<{ data: { id: string } | null; error: { name: string; message: string } | null }>;
  };
}

export type CreateResendClient = (apiKey: string) => ResendClient;

const createSdkClient: CreateResendClient = (apiKey) => new Resend(apiKey);

/** Production provider. The SDK resolves to `{ data, error }` instead of throwing. */
export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";
  private readonly client: ResendClient;

  constructor(config: { apiKey: string }, createClient: CreateResendClient = createSdkClient) {
    this.client = createClient(config.apiKey);
  }

  async send({ from, to, subject, html, text }: OutgoingEmail): Promise<string> {
    const { data, error } = await this.client.emails.send({ from, to, subject, html, text });
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Resend returned no message id");
    return data.id;
  }
}
