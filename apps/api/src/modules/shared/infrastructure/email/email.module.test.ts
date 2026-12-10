import { Test } from "@nestjs/testing";
import { EmailService } from "../../domain/email-service.js";
import { EmailModule } from "./email.module.js";
import { ProviderEmailService } from "./provider-email-service.js";

const FROM = "Agents Personas <no-reply@agents-personas.dev>";

async function bootEmailService(): Promise<EmailService> {
  const moduleRef = await Test.createTestingModule({ imports: [EmailModule] }).compile();
  return moduleRef.get(EmailService);
}

function stubEnv(env: Record<string, string | undefined>): void {
  for (const name of [
    "NODE_ENV",
    "EMAIL_FROM",
    "RESEND_API_KEY",
    "MAILTRAP_API_TOKEN",
    "MAILTRAP_SANDBOX_ID",
  ]) {
    vi.stubEnv(name, env[name]);
  }
}

describe("EmailModule", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses Resend when NODE_ENV is production", async () => {
    stubEnv({ NODE_ENV: "production", EMAIL_FROM: FROM, RESEND_API_KEY: "re_key" });

    const service = await bootEmailService();

    expect(service).toBeInstanceOf(ProviderEmailService);
    expect((service as ProviderEmailService).providerName).toBe("resend");
  });

  it("uses the Mailtrap sandbox when NODE_ENV is development", async () => {
    stubEnv({
      NODE_ENV: "development",
      EMAIL_FROM: FROM,
      MAILTRAP_API_TOKEN: "mt_token",
      MAILTRAP_SANDBOX_ID: "123456",
    });

    const service = await bootEmailService();

    expect((service as ProviderEmailService).providerName).toBe("mailtrap");
  });

  it.each([
    [{ NODE_ENV: "production", EMAIL_FROM: FROM }, "RESEND_API_KEY"],
    [{ NODE_ENV: "development", EMAIL_FROM: FROM, MAILTRAP_API_TOKEN: "t" }, "MAILTRAP_SANDBOX_ID"],
    [{ NODE_ENV: "production", RESEND_API_KEY: "re_key" }, "EMAIL_FROM"],
  ])("fails to start without a required variable (%o → %s)", async (env, variable) => {
    stubEnv(env);

    await expect(bootEmailService()).rejects.toThrow(
      `Missing required environment variable: ${variable}`,
    );
  });
});
