import { Inject, Injectable, Logger } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import { EmailService } from "../../shared/domain/email-service.js";
import { PASSWORD_HASHER, type PasswordHasher } from "../domain/password-hasher.js";
import type { AccountProfile } from "../domain/session.js";
import { USER_REPOSITORY, type UserRepository } from "../domain/user.repository.js";
import { CreateSession } from "./create-session.use-case.js";
import { newSessionEmail } from "./emails/new-session.email.js";

export interface SignInInput {
  /** Already trimmed and lowercased (004-sign-up, RN02). */
  email: string;
  password: string;
  /** `User-Agent` of the request, only for the new-session email. */
  userAgent: string | undefined;
}

export type SignInOutcome = "success" | "invalid_credentials" | "unconfirmed";

export type SignInResult =
  | { outcome: "success"; sessionToken: string; account: AccountProfile }
  | { outcome: "invalid_credentials" | "unconfirmed" };

/**
 * Signs in with email and password (006-sign-in):
 *
 * - an email without an account and a wrong password are the same outcome, and both run one
 *   bcrypt comparison, so neither the answer nor its time reveals accounts (RN03);
 * - only a confirmed account gets a session, and the "unconfirmed" outcome is only given to who
 *   knows the password (RN02, RN04);
 * - the session comes from CreateSession, which revokes the open one (RN05);
 * - every success emails `new-session`; a failed email does not undo the sign-in (RN06, FA03).
 */
@Injectable()
export class SignIn {
  private readonly logger = new Logger(SignIn.name);
  private readonly signIns: Counter;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    private readonly createSession: CreateSession,
    private readonly email: EmailService,
  ) {
    this.signIns = metrics.getMeter("api").createCounter("auth_sign_in_total", {
      description: "Valid sign-in requests, by outcome.",
    });
  }

  async execute({ email, password, userAgent }: SignInInput): Promise<SignInResult> {
    const credentials = await this.users.findCredentialsByEmail(email);
    const passwordMatches = await this.passwordHasher.verify(
      password,
      credentials?.passwordHash ?? null,
    );

    if (!credentials || !passwordMatches) {
      this.record("invalid_credentials");
      return { outcome: "invalid_credentials" };
    }

    const { account } = credentials;
    if (!account.emailConfirmedAt) {
      this.record("unconfirmed", account.id);
      return { outcome: "unconfirmed" };
    }

    const session = await this.createSession.execute(account.id);
    await this.email.send(
      newSessionEmail({
        to: account.email,
        firstName: account.firstName,
        signedInAt: new Date(),
        userAgent,
      }),
    );

    this.record("success", account.id);
    return {
      outcome: "success",
      sessionToken: session.token,
      account: {
        id: account.id,
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
      },
    };
  }

  private record(outcome: SignInOutcome, userId?: string): void {
    this.logger.log(
      userId ? { msg: "auth.sign_in", outcome, userId } : { msg: "auth.sign_in", outcome },
    );
    this.signIns.add(1, { outcome });
  }
}
