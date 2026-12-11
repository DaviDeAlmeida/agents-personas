import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { Public } from "../../../shared/interface/http/public.decorator.js";
import { ZodValidationPipe } from "../../../shared/interface/http/zod-validation.pipe.js";
import { ResetPassword } from "../../application/reset-password.use-case.js";
import { PASSWORD_MESSAGES } from "../../domain/password-policy.js";
import { linkTokenField, newPasswordField } from "./auth-request-fields.js";
import { InvalidLinkException } from "./invalid-link.exception.js";

const CONFIRMATION_REQUIRED = "Confirm your new password.";

/**
 * RN01 and RN02: the new password follows the policy ("Password is required." when empty) and the
 * confirmation equals it, character by character. The equality is checked only when both fields
 * are valid, and its error goes to `passwordConfirmation`.
 */
export const resetPasswordBodySchema = z
  .object({
    token: linkTokenField(),
    password: z
      .string({ error: PASSWORD_MESSAGES.required })
      .min(1, { error: PASSWORD_MESSAGES.required })
      .pipe(newPasswordField()),
    passwordConfirmation: z
      .string({ error: CONFIRMATION_REQUIRED })
      .min(1, { error: CONFIRMATION_REQUIRED }),
  })
  .refine((body) => body.password === body.passwordConfirmation, {
    path: ["passwordConfirmation"],
    error: "Passwords don't match.",
  });

export type ResetPasswordBody = z.output<typeof resetPasswordBodySchema>;

export interface ResetPasswordResponse {
  message: string;
}

export const RESET_PASSWORD_RESPONSE: ResetPasswordResponse = {
  message: "Your password has been reset.",
};

/** POST /api/v1/auth/reset-password: sets a new password through the emailed reset link. */
@Public()
@Controller("auth/reset-password")
export class ResetPasswordController {
  constructor(private readonly resetPassword: ResetPassword) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handle(
    @Body(new ZodValidationPipe(resetPasswordBodySchema)) body: ResetPasswordBody,
  ): Promise<ResetPasswordResponse> {
    const reset = await this.resetPassword.execute({ token: body.token, password: body.password });
    if (!reset) throw new InvalidLinkException();
    return RESET_PASSWORD_RESPONSE;
  }
}
