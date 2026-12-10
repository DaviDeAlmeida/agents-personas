import { Controller, Get } from "@nestjs/common";
import type { AccountProfile } from "../../domain/session.js";
import { CurrentUser } from "./current-user.decorator.js";

export type MeResponse = AccountProfile;

/** GET /api/v1/auth/me: the account of the current session (never password or session data). */
@Controller("auth/me")
export class MeController {
  @Get()
  getMe(@CurrentUser() account: AccountProfile): MeResponse {
    return {
      id: account.id,
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
    };
  }
}
