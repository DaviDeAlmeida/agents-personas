/** A session lasts 7 days from its creation and is not renewed by use (RN05). */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Public data of an account. Never includes the password hash or session data (RN11). */
export interface AccountProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

/** A stored session joined with its account, as found by the token hash. */
export interface SessionWithAccount {
  sessionId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  account: AccountProfile;
}

export type SessionRejection = "unknown_token" | "revoked" | "expired";

/** RN07: a session is valid when it exists, is not revoked and has not expired. */
export function checkSession(
  session: SessionWithAccount | null,
  now: Date,
):
  | { valid: true; sessionId: string; account: AccountProfile }
  | { valid: false; reason: SessionRejection } {
  if (!session) return { valid: false, reason: "unknown_token" };
  if (session.revokedAt) return { valid: false, reason: "revoked" };
  if (session.expiresAt.getTime() <= now.getTime()) return { valid: false, reason: "expired" };
  return { valid: true, sessionId: session.sessionId, account: session.account };
}
