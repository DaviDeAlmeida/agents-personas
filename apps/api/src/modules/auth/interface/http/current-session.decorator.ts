import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { AccountProfile } from "../../domain/session.js";
import type { AuthenticatedRequest } from "./bearer-auth.guard.js";

/** The session accepted by the Bearer guard: its id and its account. */
export interface CurrentSessionInfo {
  sessionId: string;
  account: AccountProfile;
}

/**
 * Injects the session of the token sent in the request (private endpoints only), for use cases
 * that act on that session itself, such as sign-out. For the account alone, use @CurrentUser().
 */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CurrentSessionInfo => {
    const { sessionId, account } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return { sessionId, account };
  },
);
