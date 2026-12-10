import { EmailService, type EmailMessage, type EmailResult } from "../domain/email-service.js";

/**
 * Test double for EmailService: no network, every sent message is kept for inspection.
 *
 * ```ts
 * const email = new InMemoryEmailService();
 * Test.createTestingModule({ imports: [AppModule] }).overrideProvider(EmailService).useValue(email);
 * expect(email.lastSentTo("ada@example.com")?.template).toBe("account-confirmation");
 * ```
 */
export class InMemoryEmailService extends EmailService {
  readonly sent: EmailMessage[] = [];
  private nextFailure: string | undefined;
  private counter = 0;

  send(message: EmailMessage): Promise<EmailResult> {
    if (this.nextFailure !== undefined) {
      const error = this.nextFailure;
      this.nextFailure = undefined;
      return Promise.resolve({ ok: false, error });
    }
    this.sent.push(message);
    this.counter += 1;
    return Promise.resolve({ ok: true, messageId: `in-memory-${String(this.counter)}` });
  }

  /** The last message sent to this address, if any. */
  lastSentTo(to: string): EmailMessage | undefined {
    return this.sent.findLast((message) => message.to === to);
  }

  /** Makes the next `send` resolve to `{ ok: false, error }`, as a provider failure would. */
  failNextSend(error = "Simulated provider failure"): void {
    this.nextFailure = error;
  }

  clear(): void {
    this.sent.length = 0;
  }
}
