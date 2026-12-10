import { Module } from "@nestjs/common";
import { EmailService } from "../../domain/email-service.js";
import { loadEmailConfig, type EmailConfig } from "./email-config.js";
import { MailtrapEmailProvider } from "./mailtrap-email-provider.js";
import { ProviderEmailService } from "./provider-email-service.js";
import { ResendEmailProvider } from "./resend-email-provider.js";

export function createEmailService(config: EmailConfig): ProviderEmailService {
  const provider =
    config.provider === "resend"
      ? new ResendEmailProvider({ apiKey: config.apiKey })
      : new MailtrapEmailProvider({ token: config.token, sandboxId: config.sandboxId });
  return new ProviderEmailService(provider, config.from);
}

/**
 * Exports the EmailService. The environment is validated while the module starts, so the API
 * refuses to boot when a variable of the active provider is missing.
 * In tests, replace it with `overrideProvider(EmailService).useValue(new InMemoryEmailService())`.
 */
@Module({
  providers: [
    {
      provide: EmailService,
      useFactory: (): EmailService => createEmailService(loadEmailConfig(process.env)),
    },
  ],
  exports: [EmailService],
})
export class EmailModule {}
