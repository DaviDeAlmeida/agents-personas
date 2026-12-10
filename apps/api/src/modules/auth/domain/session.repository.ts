import type { SessionWithAccount } from "./session.js";

export const SESSION_REPOSITORY = Symbol("SESSION_REPOSITORY");

export interface NewSession {
  userId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface ReplacedSession {
  id: string;
  /** Sessions of the account that were open and are now revoked (at most one, RN06). */
  revokedSessionIds: string[];
}

export interface SessionRepository {
  /**
   * Revokes the open sessions of the account and creates the new one in a single
   * transaction (RN06). Returns the id of the new session and the ids of the revoked ones.
   */
  replaceOpenSession(session: NewSession): Promise<ReplacedSession>;

  /** Finds a session by token hash, whatever its state, with its account. */
  findByTokenHash(tokenHash: string): Promise<SessionWithAccount | null>;
}
