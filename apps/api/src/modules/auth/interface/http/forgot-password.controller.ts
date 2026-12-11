import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { Public } from "../../../shared/interface/http/public.decorator.js";
import { ZodValidationPipe } from "../../../shared/interface/http/zod-validation.pipe.js";
import { RequestPasswordReset } from "../../application/request-password-reset.use-case.js";
import { emailField } from "./auth-request-fields.js";

export const forgotPasswordBodySchema = z.object({ email: emailField() });

export type ForgotPasswordBody = z.output<typeof forgotPasswordBodySchema>;

export interface ForgotPasswordResponse {
  message: string;
}

/** RN02: the same answer whether or not the email has an account. */
export const FORGOT_PASSWORD_RESPONSE: ForgotPasswordResponse = {
  message: "If an account exists for this email, we sent a password reset link.",
};

/**
 * POST /api/v1/auth/forgot-password: asks for a password reset link. Answers before the token is
 * issued and the email is sent (RN03).
 */
@Public()
@Controller("auth/forgot-password")
export class ForgotPasswordController {
  constructor(private readonly requestPasswordReset: RequestPasswordReset) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  handle(
    @Body(new ZodValidationPipe(forgotPasswordBodySchema)) body: ForgotPasswordBody,
  ): ForgotPasswordResponse {
    this.requestPasswordReset.execute(body.email);
    return FORGOT_PASSWORD_RESPONSE;
  }
}
