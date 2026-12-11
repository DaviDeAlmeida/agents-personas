import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@repo/ui/components/alert";
import { Button } from "@repo/ui/components/button";
import { CardContent, CardDescription, CardHeader } from "@repo/ui/components/card";
import { FieldGroup } from "@repo/ui/components/field";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useDocumentTitle } from "../hooks/use-document-title";
import { useForgotPassword } from "../hooks/use-forgot-password";
import { emailField } from "../lib/auth-fields";
import { getValidationErrors } from "../lib/validation-error";
import { FormTextField } from "./form-text-field";
import { TextLink } from "./text-link";

const forgotPasswordSchema = z.object({ email: emailField() });

type ForgotPasswordFormInput = z.input<typeof forgotPasswordSchema>;
type ForgotPasswordFormOutput = z.output<typeof forgotPasswordSchema>;

const GENERAL_ERROR = "Something went wrong. Please try again.";

/**
 * /auth/forgot-password: asks for a password reset link, then shows "Check your email". The
 * answer is the same whether the email has an account or not (008-forgot-password).
 */
export function ForgotPasswordPage() {
  useDocumentTitle("Forgot password");
  const [sentTo, setSentTo] = useState<string | null>(null);

  return sentTo ? (
    <CheckYourEmail email={sentTo} />
  ) : (
    <ForgotPasswordForm onRequested={setSentTo} />
  );
}

function ForgotPasswordForm({ onRequested }: { onRequested: (email: string) => void }) {
  const forgotPassword = useForgotPassword();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormInput, unknown, ForgotPasswordFormOutput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordFormOutput) => {
    try {
      await forgotPassword.mutateAsync(values);
      onRequested(values.email);
    } catch (error) {
      const emailError = getValidationErrors(error)?.find(({ field }) => field === "email");
      if (emailError) {
        setError("email", { type: "server", message: emailError.message }, { shouldFocus: true });
        return;
      }
      setError("root.server", { type: "server", message: GENERAL_ERROR });
    }
  };

  return (
    <>
      <CardHeader className="gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">
          Forgot your password?
        </h1>
        <CardDescription className="text-pretty">
          Enter your email and we&apos;ll send you a link to reset your password.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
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
            {errors.root?.server ? (
              <Alert variant="destructive">
                <AlertDescription className="text-destructive">
                  {errors.root.server.message}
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
              {isSubmitting ? "Sending…" : "Send reset link"}
            </Button>
          </FieldGroup>
        </form>
        <p className="text-center text-sm">
          <TextLink to="/auth/sign-in">Back to sign in</TextLink>
        </p>
      </CardContent>
    </>
  );
}

function CheckYourEmail({ email }: { email: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The form is gone: move focus to the new content so keyboard and screen reader users follow.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <>
      <CardHeader className="gap-2">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-balance outline-none"
        >
          Check your email
        </h1>
        <CardDescription className="text-base text-pretty">
          If an account exists for{" "}
          <span className="font-medium wrap-anywhere text-foreground">{email}</span>, you&apos;ll
          receive a password reset link. The link expires in 1 hour.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-center text-sm">
          <TextLink to="/auth/sign-in">Back to sign in</TextLink>
        </p>
      </CardContent>
    </>
  );
}
