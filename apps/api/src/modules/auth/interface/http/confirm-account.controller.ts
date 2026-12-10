import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { Public } from "../../../shared/interface/http/public.decorator.js";
import { ZodValidationPipe } from "../../../shared/interface/http/zod-validation.pipe.js";
import { ConfirmAccount } from "../../application/confirm-account.use-case.js";
import { InvalidLinkException } from "./invalid-link.exception.js";
import { type SessionResponse, toSessionResponse } from "./session-response.js";

const TOKEN_MAX_LENGTH = 128;

export const confirmAccountBodySchema = z.object({
  token: z
    .string({ error: "Token is required." })
    .min(1, { error: "Token is required." })
    .max(TOKEN_MAX_LENGTH, {
      error: `Token must be ${String(TOKEN_MAX_LENGTH)} characters or fewer.`,
    }),
});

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
