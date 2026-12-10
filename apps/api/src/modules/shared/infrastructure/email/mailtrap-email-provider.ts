import {
  MailtrapClient,
  type Address,
  type MailtrapClientConfig,
  type SendResponse,
} from "mailtrap";
import type { EmailProvider, OutgoingEmail } from "./email-provider.js";

/** The slice of the Mailtrap SDK this adapter uses. */
export interface MailtrapSendClient {
  send(mail: {
    from: Address;
    to: Address[];
    subject: string;
    html: string;
    text: string;
    category: string;
  }): Promise<SendResponse>;
}

export type CreateMailtrapClient = (config: MailtrapClientConfig) => MailtrapSendClient;

const createSdkClient: CreateMailtrapClient = (config) => new MailtrapClient(config);

/**
 * Provider outside production. Always in sandbox mode, so development emails land in the
 * Mailtrap sandbox and never reach real people. The SDK rejects with MailtrapError on failure.
 */
export class MailtrapEmailProvider implements EmailProvider {
  readonly name = "mailtrap";
  private readonly client: MailtrapSendClient;

  constructor(
    config: { token: string; sandboxId: number },
    createClient: CreateMailtrapClient = createSdkClient,
  ) {
    this.client = createClient({ token: config.token, sandbox: true, sandboxId: config.sandboxId });
  }

  async send({ from, to, subject, html, text, template }: OutgoingEmail): Promise<string> {
    const response = await this.client.send({
      from: parseAddress(from),
      to: [{ email: to }],
      subject,
      html,
      text,
      category: template,
    });
    const [messageId] = response.message_ids;
    if (!messageId) throw new Error("Mailtrap returned no message id");
    return messageId;
  }
}

/** `Name <email>` → `{ name, email }`; a bare address → `{ email }`. */
function parseAddress(value: string): Address {
  const match = /^(.*?)\s*<([^>]+)>$/.exec(value.trim());
  if (!match) return { email: value.trim() };
  const [, name = "", email = ""] = match;
  return name ? { name, email } : { email };
}
