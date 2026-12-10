import { Inject, Injectable, Logger } from "@nestjs/common";
import { SESSION_TTL_MS } from "../domain/session.js";
import { SESSION_REPOSITORY, type SessionRepository } from "../domain/session.repository.js";
import { generateSessionToken, hashSessionToken } from "../domain/session-token.js";

export interface CreatedSession {
  /** Plain token, returned once to the caller. Never stored nor logged. */
  token: string;
  sessionId: string;
  expiresAt: Date;
}

/**
 * Opens a new session for an account, revoking the open one (one session per account).
 * Used by the confirm-account and sign-in flows.
 */
@Injectable()
export class CreateSession {
  private readonly logger = new Logger(CreateSession.name);

  constructor(@Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository) {}

  async execute(userId: string): Promise<CreatedSession> {
    const token = generateSessionToken();
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + SESSION_TTL_MS);

    const { id, revokedSessionIds } = await this.sessions.replaceOpenSession({
      userId,
      tokenHash: hashSessionToken(token),
      createdAt,
      expiresAt,
    });

    for (const revokedId of revokedSessionIds) {
      this.logger.log({ msg: "session.revoked", userId, sessionId: revokedId });
    }
    this.logger.log({ msg: "session.created", userId, sessionId: id });
    return { token, sessionId: id, expiresAt };
  }
}
