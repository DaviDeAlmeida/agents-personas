import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@repo/ui/components/alert";
import { Button } from "@repo/ui/components/button";
import { CardContent, CardHeader } from "@repo/ui/components/card";
import { FieldGroup } from "@repo/ui/components/field";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { useDocumentTitle } from "../hooks/use-document-title";
import { useSignIn } from "../hooks/use-sign-in";
import { useStartSession } from "../hooks/use-start-session";
import { ApiError } from "../lib/api-client";
import { currentPasswordField, emailField } from "../lib/auth-fields";
import { getValidationErrors } from "../lib/validation-error";
import { EmailNotConfirmedAlert } from "./email-not-confirmed-alert";
import { FormTextField } from "./form-text-field";
import { TextLink } from "./text-link";

const signInSchema = z.object({
  email: emailField(),
  password: currentPasswordField(),
});

type SignInFormInput = z.input<typeof signInSchema>;
type SignInFormOutput = z.output<typeof signInSchema>;
type SignInField = keyof SignInFormInput;

/** Kind of the error shown in the alert above the button; the RHF `root.server` error type. */
type SignInErrorKind = "invalid_credentials" | "unconfirmed" | "general";

const FIELDS: readonly SignInField[] = ["email", "password"];
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const MESSAGES: Record<Exclude<SignInErrorKind, "unconfirmed">, string> = {
  invalid_credentials: "Invalid email or password.",
  general: "Something went wrong. Please try again.",
};

const routeApi = getRouteApi("/auth/sign-in");

function isSignInField(field: string): field is SignInField {
  return (FIELDS as readonly string[]).includes(field);
}

function errorKind(error: unknown): SignInErrorKind {
  if (error instanceof ApiError && error.status === HTTP_UNAUTHORIZED) return "invalid_credentials";
  if (error instanceof ApiError && error.status === HTTP_FORBIDDEN) return "unconfirmed";
  return "general";
}

/** /auth/sign-in: signs in with email and password and goes to /app (006-sign-in). */
export function SignInPage() {
  useDocumentTitle("Sign in");
  // 009-reset-password: the success message after a password reset.
  const { reset } = routeApi.useSearch();
  const signIn = useSignIn();
  const startSession = useStartSession();
  const alertRef = useRef<HTMLDivElement>(null);
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormInput, unknown, SignInFormOutput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: SignInFormOutput) => {
    try {
      const session = await signIn.mutateAsync(values);
      await startSession(session);
    } catch (error) {
      const fieldErrors = getValidationErrors(error)?.filter(({ field }) => isSignInField(field));
      if (fieldErrors?.length) {
        fieldErrors.forEach(({ field, message }, index) => {
          if (isSignInField(field)) {
            setError(field, { type: "server", message }, { shouldFocus: index === 0 });
          }
        });
        return;
      }
      const kind = errorKind(error);
      // FA01: keep the email, clear the password.
      if (kind === "invalid_credentials") resetField("password");
      setError("root.server", {
        type: kind,
        message: kind === "unconfirmed" ? "" : MESSAGES[kind],
      });
    }
  };

  // The current value, for the "Resend confirmation email" link (010-resend-confirmation, RN06).
  const typedEmail = useWatch({ control, name: "email" });
  const serverError = errors.root?.server;
  const serverErrorKind = serverError?.type as SignInErrorKind | undefined;

  // Move focus to the alert when one appears, so keyboard and screen reader users notice it.
  useEffect(() => {
    if (serverErrorKind) alertRef.current?.focus();
  }, [serverError, serverErrorKind]);

  return (
    <>
      <CardHeader>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Sign in</h1>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {reset === "success" ? (
          <Alert role="status" className="border-light-cyan bg-mint-cream">
            <AlertDescription className="text-foreground">
              Your password has been reset. Sign in with your new password.
            </AlertDescription>
          </Alert>
        ) : null}
        <form noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
          <FieldGroup>
            <FormTextField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              error={errors.email?.message}
              {...register("email")}
            />
            <div className="flex flex-col gap-2">
              <FormTextField
                id="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                error={errors.password?.message}
                {...register("password")}
              />
              <p className="text-right text-sm">
                <TextLink to="/auth/forgot-password">Forgot password?</TextLink>
              </p>
            </div>
            {serverErrorKind === "unconfirmed" ? (
              <EmailNotConfirmedAlert ref={alertRef} email={typedEmail} />
            ) : null}
            {serverErrorKind && serverErrorKind !== "unconfirmed" ? (
              <Alert ref={alertRef} tabIndex={-1} variant="destructive" className="outline-none">
                <AlertDescription className="text-destructive">
                  {serverError?.message}
                </AlertDescription>
              </Alert>
            ) : null}
            <Button
              type="submit"
              size="lg"
              className="h-10 w-full"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Signing in…" : "Sign in"}
            </Button>
          </FieldGroup>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          <span>Don&apos;t have an account?</span>{" "}
          <TextLink to="/auth/sign-up">Create one</TextLink>
        </p>
      </CardContent>
    </>
  );
}
