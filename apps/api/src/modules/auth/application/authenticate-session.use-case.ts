import { Inject, Injectable } from "@nestjs/common";
import { type AccountProfile, checkSession, type SessionRejection } from "../domain/session.js";
import { SESSION_REPOSITORY, type SessionRepository } from "../domain/session.repository.js";
import { hashSessionToken } from "../domain/session-token.js";

export type AuthenticationResult =
  | { authenticated: true; sessionId: string; account: AccountProfile }
  | { authenticated: false; reason: SessionRejection };

/** Finds the session of a token and its account, if the session is valid (RN07). */
@Injectable()
export class AuthenticateSession {
  constructor(@Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository) {}

  async execute(token: string): Promise<AuthenticationResult> {
    const session = await this.sessions.findByTokenHash(hashSessionToken(token));
    const check = checkSession(session, new Date());
    return check.valid
      ? { authenticated: true, sessionId: check.sessionId, account: check.account }
      : { authenticated: false, reason: check.reason };
  }
}
