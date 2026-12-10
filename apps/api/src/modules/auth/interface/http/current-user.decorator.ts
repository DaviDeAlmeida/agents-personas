import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { AccountProfile } from "../../domain/session.js";
import type { AuthenticatedRequest } from "./bearer-auth.guard.js";

/** Injects the account of the session accepted by the Bearer guard (private endpoints only). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccountProfile =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().account,
);
