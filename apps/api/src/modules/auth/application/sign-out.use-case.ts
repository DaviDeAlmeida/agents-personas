import { Inject, Injectable, Logger } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import { SESSION_REPOSITORY, type SessionRepository } from "../domain/session.repository.js";

export interface SignOutInput {
  userId: string;
  /** The session of the token sent in the request: the only one revoked (RN01). */
  sessionId: string;
}

/** Ends the current session (007-sign-out): fills `revoked_at` of that session only (RN01). */
@Injectable()
export class SignOut {
  private readonly logger = new Logger(SignOut.name);
  private readonly signOuts: Counter;

  constructor(@Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository) {
    this.signOuts = metrics.getMeter("api").createCounter("auth_sign_out_total", {
      description: "Sessions ended by sign-out.",
    });
  }

  async execute({ userId, sessionId }: SignOutInput): Promise<void> {
    await this.sessions.revoke(sessionId, new Date());
    this.logger.log({ msg: "auth.sign_out", userId, sessionId });
    this.signOuts.add(1);
  }
}
