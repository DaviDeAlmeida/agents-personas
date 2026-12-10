import type { EmailMessage } from "../../domain/email-service.js";
import type { EmailProvider } from "./email-provider.js";
import { ProviderEmailService, type EmailLogger } from "./provider-email-service.js";

const FROM = "Agents Personas <no-reply@agents-personas.dev>";

const message: EmailMessage = {
  to: "ada@example.com",
  subject: "Confirm your account",
  html: "<p>Hi</p>",
  text: "Hi",
  template: "account-confirmation",
};

function setup(send: EmailProvider["send"]) {
  const providerSend = vi.fn(send);
  const provider: EmailProvider = { name: "resend", send: providerSend };
  const logger = { log: vi.fn(), error: vi.fn() } satisfies EmailLogger;
  const service = new ProviderEmailService(provider, FROM, { logger });
  return { providerSend, logger, service };
}

function loggedText(logger: { log: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> }) {
  return JSON.stringify([...logger.log.mock.calls, ...logger.error.mock.calls]);
}

describe("ProviderEmailService", () => {
  it("sends through the active provider from EMAIL_FROM and resolves to the message id", async () => {
    const { providerSend, service } = setup(() => Promise.resolve("msg_1"));

    await expect(service.send(message)).resolves.toEqual({ ok: true, messageId: "msg_1" });
    expect(providerSend).toHaveBeenCalledWith({ ...message, from: FROM });
    expect(service.providerName).toBe("resend");
  });

  it("logs email.sent with the provider, template, message id and only the recipient domain", async () => {
    const { logger, service } = setup(() => Promise.resolve("msg_1"));

    await service.send(message);

    expect(logger.log).toHaveBeenCalledWith({
      msg: "email.sent",
      provider: "resend",
      template: "account-confirmation",
      messageId: "msg_1",
      recipientDomain: "example.com",
    });
    expect(loggedText(logger)).not.toContain("ada@example.com");
    expect(loggedText(logger)).not.toContain("<p>Hi</p>");
  });

  it("does not throw when the provider fails, resolves to the error and logs email.failed", async () => {
    const { logger, service } = setup(() => Promise.reject(new Error("Invalid API key")));

    await expect(service.send(message)).resolves.toEqual({ ok: false, error: "Invalid API key" });
    expect(logger.error).toHaveBeenCalledWith({
      msg: "email.failed",
      provider: "resend",
      template: "account-confirmation",
      error: "Invalid API key",
      recipientDomain: "example.com",
    });
  });

  it("removes the recipient address from a provider error message", async () => {
    const { logger, service } = setup(() =>
      Promise.reject(new Error("ada@example.com is on the suppression list")),
    );

    const result = await service.send(message);

    expect(result).toEqual({ ok: false, error: "[recipient] is on the suppression list" });
    expect(loggedText(logger)).not.toContain("ada@example.com");
  });

  it("handles a provider that throws a non-Error value", async () => {
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- simulates a misbehaving SDK
    const { service } = setup(() => Promise.reject("network down"));

    await expect(service.send(message)).resolves.toEqual({ ok: false, error: "network down" });
  });

  describe("timeout", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("gives up after 10 seconds and resolves to a failure", async () => {
      const { logger, service } = setup(() => new Promise<string>(() => undefined));

      const result = service.send(message);
      await vi.advanceTimersByTimeAsync(10_000);

      await expect(result).resolves.toEqual({
        ok: false,
        error: "Email provider timed out after 10000ms",
      });
      expect(logger.error).toHaveBeenCalledWith(expect.objectContaining({ msg: "email.failed" }));
    });
  });
});
