import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { Public } from "../../../shared/interface/http/public.decorator.js";
import { ZodValidationPipe } from "../../../shared/interface/http/zod-validation.pipe.js";
import { ResendAccountConfirmation } from "../../application/resend-account-confirmation.use-case.js";
import { emailField } from "./auth-request-fields.js";

export const resendConfirmationBodySchema = z.object({ email: emailField() });

export type ResendConfirmationBody = z.output<typeof resendConfirmationBodySchema>;

export interface ResendConfirmationResponse {
  message: string;
}

/** RN02: the same answer whatever the state of the account. */
export const RESEND_CONFIRMATION_RESPONSE: ResendConfirmationResponse = {
  message: "If your account still needs confirmation, we sent a new link.",
};

/**
 * POST /api/v1/auth/resend-confirmation: emails a new confirmation link to an unconfirmed
 * account. Answers before looking up the account (RN03).
 */
@Public()
@Controller("auth/resend-confirmation")
export class ResendConfirmationController {
  constructor(private readonly resendAccountConfirmation: ResendAccountConfirmation) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  handle(
    @Body(new ZodValidationPipe(resendConfirmationBodySchema)) body: ResendConfirmationBody,
  ): ResendConfirmationResponse {
    this.resendAccountConfirmation.execute(body.email);
    return RESEND_CONFIRMATION_RESPONSE;
  }
}
