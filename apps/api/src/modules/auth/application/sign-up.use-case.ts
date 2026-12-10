import { Inject, Injectable, Logger } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import { EmailService } from "../../shared/domain/email-service.js";
import type { Account } from "../domain/account.js";
import { PASSWORD_HASHER, type PasswordHasher } from "../domain/password-hasher.js";
import { USER_REPOSITORY, type UserRepository } from "../domain/user.repository.js";
import { signUpAttemptEmail } from "./emails/sign-up-attempt.email.js";
import { IssueAccountConfirmation } from "./issue-account-confirmation.use-case.js";

/** Validated and normalized sign-up data (trimmed names, trimmed and lowercased email). */
export interface SignUpInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export type SignUpOutcome = "created" | "existing_confirmed" | "existing_unconfirmed";

/**
 * Creates a pending account and sends the confirmation link. The caller always gets the same
 * answer, whether the email had an account or not (RN03):
 *
 * - new email: creates the account (`email_confirmed_at` null) and issues the confirmation;
 * - confirmed account (FA01): changes nothing and emails `sign-up-attempt` to the owner;
 * - unconfirmed account (FA02): changes nothing and issues a new confirmation.
 *
 * The bcrypt hash is computed on every call, and every outcome sends exactly one email, so the
 * response time does not reveal accounts either (RN06). No session is created (RN11).
 */
@Injectable()
export class SignUp {
  private readonly logger = new Logger(SignUp.name);
  private readonly signUps: Counter;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    private readonly issueAccountConfirmation: IssueAccountConfirmation,
    private readonly email: EmailService,
  ) {
    this.signUps = metrics.getMeter("api").createCounter("auth_sign_up_total", {
      description: "Valid sign-up requests, by outcome.",
    });
  }

  async execute(input: SignUpInput): Promise<SignUpOutcome> {
    const passwordHash = await this.passwordHasher.hash(input.password);

    // Insert first: the unique email makes concurrent sign-ups end up in the "existing" branch.
    const created = await this.users.createIfEmailFree({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      passwordHash,
    });

    let account: Account;
    let outcome: SignUpOutcome;
    if (created) {
      account = created;
      outcome = "created";
    } else {
      const existing = await this.users.findByEmail(input.email);
      if (!existing) throw new Error("Sign-up email conflicted but no account was found.");
      account = existing;
      outcome = existing.emailConfirmedAt ? "existing_confirmed" : "existing_unconfirmed";
    }

    if (outcome === "existing_confirmed") {
      await this.email.send(
        signUpAttemptEmail({ to: account.email, firstName: account.firstName }),
      );
    } else {
      await this.issueAccountConfirmation.execute(account);
    }

    this.logger.log({ msg: "auth.sign_up", outcome, userId: account.id });
    this.signUps.add(1, { outcome });
    return outcome;
  }
}
