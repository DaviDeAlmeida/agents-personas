import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@repo/ui/components/alert";
import { Button } from "@repo/ui/components/button";
import { CardContent, CardDescription, CardHeader } from "@repo/ui/components/card";
import { FieldGroup } from "@repo/ui/components/field";
import { useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useDocumentTitle } from "../hooks/use-document-title";
import { useResendConfirmation } from "../hooks/use-resend-confirmation";
import { emailField } from "../lib/auth-fields";
import { getValidationErrors } from "../lib/validation-error";
import { FormTextField } from "./form-text-field";
import { TextLink } from "./text-link";

const resendSchema = z.object({ email: emailField() });

type ResendFormInput = z.input<typeof resendSchema>;
type ResendFormOutput = z.output<typeof resendSchema>;

const GENERAL_ERROR = "Something went wrong. Please try again.";
const HEADING_CLASS = "text-2xl font-semibold tracking-tight text-balance";

/**
 * /auth/resend-confirmation: asks for a new account confirmation link, then shows
 * "Check your email" whatever the state of the account (010-resend-confirmation). The email typed
 * on /auth/sign-in arrives in the router's navigation state, never in the URL (RN06).
 */
export function ResendConfirmationPage() {
  useDocumentTitle("Resend confirmation");
  const [sentTo, setSentTo] = useState<string | null>(null);

  return sentTo ? <CheckYourEmail email={sentTo} /> : <ResendForm onSent={setSentTo} />;
}

function ResendForm({ onSent }: { onSent: (email: string) => void }) {
  const initialEmail = useLocation({
    select: (location) => location.state.resendConfirmationEmail,
  });
  const resendConfirmation = useResendConfirmation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResendFormInput, unknown, ResendFormOutput>({
    resolver: zodResolver(resendSchema),
    defaultValues: { email: initialEmail ?? "" },
  });

  const onSubmit = async ({ email }: ResendFormOutput) => {
    try {
      await resendConfirmation.mutateAsync(email);
      onSent(email);
    } catch (error) {
      const fieldError = getValidationErrors(error)?.find(({ field }) => field === "email");
      if (fieldError) {
        setError("email", { type: "server", message: fieldError.message }, { shouldFocus: true });
        return;
      }
      setError("root.server", { type: "server", message: GENERAL_ERROR });
    }
  };

  return (
    <>
      <CardHeader className="gap-2">
        <h1 className={HEADING_CLASS}>Resend confirmation email</h1>
        <CardDescription className="text-base text-pretty">
          Enter the email you signed up with and we&apos;ll send you a new confirmation link.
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
              {isSubmitting ? "Sending…" : "Send new link"}
            </Button>
          </FieldGroup>
        </form>
        <BackToSignIn />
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
        <h1 ref={headingRef} tabIndex={-1} className={`${HEADING_CLASS} outline-none`}>
          Check your email
        </h1>
        <CardDescription className="text-base text-pretty">
          If <span className="font-medium wrap-anywhere text-foreground">{email}</span> still needs
          confirmation, you&apos;ll receive a new link. The link expires in 24 hours.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <BackToSignIn />
      </CardContent>
    </>
  );
}

function BackToSignIn() {
  return (
    <p className="text-center text-sm text-muted-foreground">
      <TextLink to="/auth/sign-in">Back to sign in</TextLink>
    </p>
  );
}
