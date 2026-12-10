import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { z } from "zod";
import { Public } from "../../../shared/interface/http/public.decorator.js";
import { ZodValidationPipe } from "../../../shared/interface/http/zod-validation.pipe.js";
import { SignIn } from "../../application/sign-in.use-case.js";
import { currentPasswordField, emailField } from "./auth-request-fields.js";
import { type SessionResponse, toSessionResponse } from "./session-response.js";

export const signInBodySchema = z.object({
  email: emailField(),
  password: currentPasswordField(),
});

export type SignInBody = z.output<typeof signInBodySchema>;

/** POST /api/v1/auth/sign-in: checks the credentials and opens a session (006-sign-in). */
@Public()
@Controller("auth/sign-in")
export class SignInController {
  constructor(private readonly signIn: SignIn) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handle(
    @Body(new ZodValidationPipe(signInBodySchema)) body: SignInBody,
    @Headers("user-agent") userAgent: string | undefined,
  ): Promise<SessionResponse> {
    const result = await this.signIn.execute({ ...body, userAgent });
    switch (result.outcome) {
      case "success":
        return toSessionResponse(result.sessionToken, result.account);
      case "invalid_credentials":
        // RN03: the same answer for an email without an account and a wrong password.
        throw new UnauthorizedException({
          statusCode: HttpStatus.UNAUTHORIZED,
          message: "Invalid email or password",
        });
      case "unconfirmed":
        throw new ForbiddenException({
          statusCode: HttpStatus.FORBIDDEN,
          message: "Email not confirmed",
        });
    }
  }
}
