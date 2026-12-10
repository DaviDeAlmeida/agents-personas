import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "../../../shared/interface/http/public.decorator.js";
import { AuthenticateSession } from "../../application/authenticate-session.use-case.js";
import type { AccountProfile } from "../../domain/session.js";

/** The parts of the HTTP request (Express) that the guard reads. */
interface HttpRequest {
  method: string;
  path: string;
  headers: { authorization?: string };
}

/** Request after the guard accepted it: carries the id of the session and its account. */
export interface AuthenticatedRequest extends HttpRequest {
  sessionId: string;
  account: AccountProfile;
}

type UnauthorizedReason =
  "missing_token" | "malformed_header" | "unknown_token" | "revoked" | "expired";

const BEARER_HEADER = /^Bearer ([A-Za-z0-9\-._~+/]+=*)$/;

/**
 * Global guard (RN08): every endpoint requires a valid session token in
 * `Authorization: Bearer <token>`, except those marked with @Public().
 * Every rejection is the same 401 body (RN09); the reason only goes to the logs.
 */
@Injectable()
export class BearerAuthGuard implements CanActivate {
  private readonly logger = new Logger(BearerAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly authenticateSession: AuthenticateSession,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<HttpRequest>();
    const header = request.headers.authorization;
    if (!header) this.reject(request, "missing_token");

    const token = BEARER_HEADER.exec(header)?.[1];
    if (!token) this.reject(request, "malformed_header");

    const result = await this.authenticateSession.execute(token);
    if (!result.authenticated) this.reject(request, result.reason);

    const authenticated = request as AuthenticatedRequest;
    authenticated.sessionId = result.sessionId;
    authenticated.account = result.account;
    return true;
  }

  private reject(request: HttpRequest, reason: UnauthorizedReason): never {
    this.logger.warn({
      msg: "auth.unauthorized",
      reason,
      route: `${request.method} ${request.path}`,
    });
    throw new UnauthorizedException();
  }
}
