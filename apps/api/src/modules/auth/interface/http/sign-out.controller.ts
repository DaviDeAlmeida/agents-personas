import { Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { SignOut } from "../../application/sign-out.use-case.js";
import { CurrentSession, type CurrentSessionInfo } from "./current-session.decorator.js";

/**
 * POST /api/v1/auth/sign-out: revokes the session of the token sent (007-sign-out). Private: the
 * global Bearer guard answers 401 without a valid session (RN02).
 */
@Controller("auth/sign-out")
export class SignOutController {
  constructor(private readonly signOut: SignOut) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async handle(@CurrentSession() { sessionId, account }: CurrentSessionInfo): Promise<void> {
    await this.signOut.execute({ userId: account.id, sessionId });
  }
}
