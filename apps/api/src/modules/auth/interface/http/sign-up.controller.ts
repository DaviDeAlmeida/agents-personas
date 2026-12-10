import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { Public } from "../../../shared/interface/http/public.decorator.js";
import { ZodValidationPipe } from "../../../shared/interface/http/zod-validation.pipe.js";
import { SignUp } from "../../application/sign-up.use-case.js";
import { emailField, nameField, newPasswordField } from "./auth-request-fields.js";

export const signUpBodySchema = z.object({
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
  email: emailField(),
  password: newPasswordField(),
});

export type SignUpBody = z.output<typeof signUpBodySchema>;

export interface SignUpResponse {
  message: string;
}

/** RN03: the same answer whether or not the email has an account. */
export const SIGN_UP_RESPONSE: SignUpResponse = {
  message: "Check your email to confirm your account.",
};

/** POST /api/v1/auth/sign-up: creates a pending account and emails the confirmation link. */
@Public()
@Controller("auth/sign-up")
export class SignUpController {
  constructor(private readonly signUp: SignUp) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async handle(
    @Body(new ZodValidationPipe(signUpBodySchema)) body: SignUpBody,
  ): Promise<SignUpResponse> {
    await this.signUp.execute(body);
    return SIGN_UP_RESPONSE;
  }
}
