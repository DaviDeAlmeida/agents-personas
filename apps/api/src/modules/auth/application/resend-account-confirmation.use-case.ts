import { Inject, Injectable, Logger } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import { DeferredTasks } from "../../shared/domain/deferred-tasks.js";
import { USER_REPOSITORY, type UserRepository } from "../domain/user.repository.js";
import { IssueAccountConfirmation } from "./issue-account-confirmation.use-case.js";

export type ResendConfirmationOutcome = "issued" | "already_confirmed" | "no_account";

/**
 * Sends a new account confirmation link (010-resend-confirmation) without revealing accounts:
 * `execute` only schedules the work, so the caller answers the same way, in the same time,
 * whatever the state of the email (RN02, RN03). After the response:
 *
 * - an unconfirmed account gets a new link through IssueAccountConfirmation, which replaces the
 *   previous one and is valid for 24 h (RN04, RN05);
 * - a confirmed account or an email without an account changes nothing (FA01, FA02).
 */
@Injectable()
export class ResendAccountConfirmation {
  private readonly logger = new Logger(ResendAccountConfirmation.name);
  private readonly resends: Counter;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly issueAccountConfirmation: IssueAccountConfirmation,
    private readonly deferredTasks: DeferredTasks,
  ) {
    this.resends = metrics.getMeter("api").createCounter("auth_confirmation_resend_total", {
      description: "Valid resend-confirmation requests, by outcome.",
    });
  }

  /** @param email already trimmed and lowercased (004-sign-up, RN02). */
  execute(email: string): void {
    this.deferredTasks.schedule("resend-account-confirmation", () => this.resend(email));
  }

  private async resend(email: string): Promise<void> {
    const account = await this.users.findByEmail(email);
    if (!account) {
      this.record("no_account");
      return;
    }
    if (account.emailConfirmedAt) {
      this.record("already_confirmed", account.id);
      return;
    }
    await this.issueAccountConfirmation.execute(account);
    this.record("issued", account.id);
  }

  private record(outcome: ResendConfirmationOutcome, userId?: string): void {
    const msg = "auth.confirmation_resend_requested";
    this.logger.log(userId ? { msg, outcome, userId } : { msg, outcome });
    this.resends.add(1, { outcome });
  }
}
