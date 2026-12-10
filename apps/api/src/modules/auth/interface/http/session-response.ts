import type { AccountProfile } from "../../domain/session.js";

/**
 * Body of the endpoints that open a session (confirm-account, sign-in): the plain session token,
 * delivered once, and the public data of the account.
 */
export interface SessionResponse {
  sessionToken: string;
  user: AccountProfile;
}

export function toSessionResponse(sessionToken: string, account: AccountProfile): SessionResponse {
  return {
    sessionToken,
    user: {
      id: account.id,
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
    },
  };
}
