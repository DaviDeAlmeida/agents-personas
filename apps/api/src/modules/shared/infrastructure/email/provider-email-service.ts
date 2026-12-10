import { Logger } from "@nestjs/common";
import { SpanStatusCode, trace } from "@opentelemetry/api";
import { EmailService, type EmailMessage, type EmailResult } from "../../domain/email-service.js";
import type { EmailProvider, EmailProviderName } from "./email-provider.js";

/** Structured logger; Nest's Logger satisfies it and nestjs-pino turns the objects into fields. */
export interface EmailLogger {
  log(message: object): void;
  error(message: object): void;
}

export const EMAIL_SEND_TIMEOUT_MS = 10_000;

const tracer = trace.getTracer("api");

/**
 * EmailService backed by one provider. Adds the EMAIL_FROM sender, a timeout, the `email.send`
 * span and the `email.sent` / `email.failed` logs, and turns every failure into `{ ok: false }`.
 * Logs carry only the recipient domain: never the address, the body or tokens.
 */
export class ProviderEmailService extends EmailService {
  private readonly logger: EmailLogger;
  private readonly timeoutMs: number;

  constructor(
    private readonly provider: EmailProvider,
    private readonly from: string,
    options: { logger?: EmailLogger; timeoutMs?: number } = {},
  ) {
    super();
    this.logger = options.logger ?? new Logger(EmailService.name);
    this.timeoutMs = options.timeoutMs ?? EMAIL_SEND_TIMEOUT_MS;
  }

  get providerName(): EmailProviderName {
    return this.provider.name;
  }

  send(message: EmailMessage): Promise<EmailResult> {
    const context = {
      provider: this.provider.name,
      template: message.template,
    };

    return tracer.startActiveSpan(
      "email.send",
      { attributes: { "email.provider": context.provider, "email.template": context.template } },
      async (span): Promise<EmailResult> => {
        try {
          const messageId = await this.withTimeout(
            this.provider.send({ ...message, from: this.from }),
          );
          this.logger.log({
            msg: "email.sent",
            ...context,
            messageId,
            recipientDomain: domainOf(message.to),
          });
          return { ok: true, messageId };
        } catch (cause) {
          const error = describeError(cause, message.to);
          span.setStatus({ code: SpanStatusCode.ERROR, message: error });
          this.logger.error({
            msg: "email.failed",
            ...context,
            error,
            recipientDomain: domainOf(message.to),
          });
          return { ok: false, error };
        } finally {
          span.end();
        }
      },
    );
  }

  private async withTimeout<T>(promise: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`Email provider timed out after ${String(this.timeoutMs)}ms`));
      }, this.timeoutMs);
    });
    try {
      return await Promise.race([promise, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}

function domainOf(address: string): string {
  return address.slice(address.lastIndexOf("@") + 1).toLowerCase();
}

/** Provider message without personal data: the recipient address is masked. */
function describeError(cause: unknown, recipient: string): string {
  const message = cause instanceof Error ? cause.message : String(cause);
  return message.split(recipient).join("[recipient]");
}
