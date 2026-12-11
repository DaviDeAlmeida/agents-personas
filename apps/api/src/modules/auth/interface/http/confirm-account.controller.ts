import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { Public } from "../../../shared/interface/http/public.decorator.js";
import { ZodValidationPipe } from "../../../shared/interface/http/zod-validation.pipe.js";
import { ConfirmAccount } from "../../application/confirm-account.use-case.js";
import { linkTokenField } from "./auth-request-fields.js";
import { InvalidLinkException } from "./invalid-link.exception.js";
import { type SessionResponse, toSessionResponse } from "./session-response.js";

export const confirmAccountBodySchema = z.object({ token: linkTokenField() });

export type ConfirmAccountBody = z.output<typeof confirmAccountBodySchema>;

/** POST /api/v1/auth/confirm-account: confirms the account of the link and opens its session. */
@Public()
@Controller("auth/confirm-account")
export class ConfirmAccountController {
  constructor(private readonly confirmAccount: ConfirmAccount) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handle(
    @Body(new ZodValidationPipe(confirmAccountBodySchema)) body: ConfirmAccountBody,
  ): Promise<SessionResponse> {
    const result = await this.confirmAccount.execute(body.token);
    if (!result.confirmed) throw new InvalidLinkException();
    return toSessionResponse(result.sessionToken, result.account);
  }
}
