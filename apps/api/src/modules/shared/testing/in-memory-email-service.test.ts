import { Controller, Post, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types.js";
import { EmailService } from "../domain/email-service.js";
import { EmailModule } from "../infrastructure/email/email.module.js";
import { InMemoryEmailService } from "./in-memory-email-service.js";

const message = {
  to: "ada@example.com",
  subject: "Confirm your account",
  html: "<p>Hi</p>",
  text: "Hi",
  template: "account-confirmation",
};

describe("InMemoryEmailService", () => {
  it("keeps every sent message for inspection and resolves to a fake message id", async () => {
    const email = new InMemoryEmailService();

    await expect(email.send(message)).resolves.toEqual({ ok: true, messageId: "in-memory-1" });
    await email.send({ ...message, to: "grace@example.com", template: "new-session" });

    expect(email.sent).toEqual([
      message,
      { ...message, to: "grace@example.com", template: "new-session" },
    ]);
    expect(email.lastSentTo("ada@example.com")).toEqual(message);
    expect(email.lastSentTo("nobody@example.com")).toBeUndefined();
  });

  it("can simulate a provider failure for the next send", async () => {
    const email = new InMemoryEmailService();

    email.failNextSend("Provider unavailable");

    await expect(email.send(message)).resolves.toEqual({
      ok: false,
      error: "Provider unavailable",
    });
    expect(email.sent).toEqual([]);
    await expect(email.send(message)).resolves.toMatchObject({ ok: true });
  });

  it("clears the sent messages", async () => {
    const email = new InMemoryEmailService();
    await email.send(message);

    email.clear();

    expect(email.sent).toEqual([]);
  });

  describe("replacing the EmailModule in a Nest application", () => {
    @Controller("email-probe")
    class EmailProbeController {
      constructor(private readonly email: EmailService) {}

      @Post()
      async send(): Promise<{ ok: boolean }> {
        return { ok: (await this.email.send(message)).ok };
      }
    }

    let app: INestApplication<App>;
    const email = new InMemoryEmailService();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [EmailModule],
        controllers: [EmailProbeController],
      })
        .overrideProvider(EmailService)
        .useValue(email)
        .compile();
      app = moduleRef.createNestApplication();
      await app.init();
    });

    afterAll(async () => {
      await app.close();
      fetchSpy.mockRestore();
    });

    it("captures the message without any network call", async () => {
      const response = await request(app.getHttpServer()).post("/email-probe");

      expect(response.body).toEqual({ ok: true });
      expect(email.lastSentTo("ada@example.com")).toEqual(message);
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });
});
