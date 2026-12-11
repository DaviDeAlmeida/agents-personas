import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@repo/ui/components/alert";
import { Button } from "@repo/ui/components/button";
import { CardContent, CardHeader } from "@repo/ui/components/card";
import { FieldGroup } from "@repo/ui/components/field";
import { useQueryClient } from "@tanstack/react-query";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useDocumentTitle } from "../hooks/use-document-title";
import { useResetPassword } from "../hooks/use-reset-password";
import { ApiError } from "../lib/api-client";
import { newPasswordField } from "../lib/auth-fields";
import { PASSWORD_HINT, PASSWORD_MESSAGES } from "../lib/password-policy";
import { clearSessionToken } from "../lib/session-token";
import { getValidationErrors } from "../lib/validation-error";
import { FormTextField } from "./form-text-field";
import { TextLink } from "./text-link";

const CONFIRMATION_REQUIRED = "Confirm your new password.";

/**
 * RN01 and RN02, with the same messages as the API: the new password follows the policy and the
 * confirmation equals it. The equality is checked once both fields are valid.
 */
const resetPasswordSchema = z
  .object({
    password: z.string().min(1, { error: PASSWORD_MESSAGES.required }).pipe(newPasswordField()),
    passwordConfirmation: z.string().min(1, { error: CONFIRMATION_REQUIRED }),
  })
  .refine((values) => values.password === values.passwordConfirmation, {
    path: ["passwordConfirmation"],
    error: "Passwords don't match.",
  });

type ResetPasswordFormInput = z.input<typeof resetPasswordSchema>;
type ResetPasswordFormOutput = z.output<typeof resetPasswordSchema>;
type ResetPasswordField = keyof ResetPasswordFormInput;

const FIELDS: readonly ResetPasswordField[] = ["password", "passwordConfirmation"];
const HTTP_BAD_REQUEST = 400;
const GENERAL_ERROR = "Something went wrong. Please try again.";
const HEADING_CLASS = "text-2xl font-semibold tracking-tight text-balance outline-none";

function isResetPasswordField(field: string): field is ResetPasswordField {
  return (FIELDS as readonly string[]).includes(field);
}

const routeApi = getRouteApi("/auth/reset-password");

/**
 * /auth/reset-password: sets a new password through the emailed link (009-reset-password). On
 * success it signs out locally (the API revoked every session) and goes to /auth/sign-in with the
 * success message, replacing the history entry so the link leaves the history. Without `?token=`
 * or when the API refuses the token, it shows the invalid link state. Works with a session (FA07).
 */
export function ResetPasswordPage() {
  useDocumentTitle("Reset password");
  const { token } = routeApi.useSearch();
  const [linkRefused, setLinkRefused] = useState(false);

  return !token || linkRefused ? (
    <InvalidLink />
  ) : (
    <ResetPasswordForm
      token={token}
      onLinkRefused={() => {
        setLinkRefused(true);
      }}
    />
  );
}

interface ResetPasswordFormProps {
  token: string;
  onLinkRefused: () => void;
}

function ResetPasswordForm({ token, onLinkRefused }: ResetPasswordFormProps) {
  const resetPassword = useResetPassword();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormInput, unknown, ResetPasswordFormOutput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", passwordConfirmation: "" },
  });

  const onSubmit = async (values: ResetPasswordFormOutput) => {
    try {
      await resetPassword.mutateAsync({ token, ...values });
    } catch (error) {
      const fieldErrors = getValidationErrors(error)?.filter(({ field }) =>
        isResetPasswordField(field),
      );
      if (fieldErrors?.length) {
        fieldErrors.forEach(({ field, message }, index) => {
          if (isResetPasswordField(field)) {
            setError(field, { type: "server", message }, { shouldFocus: index === 0 });
          }
        });
        return;
      }
      // FA02: any other 400 means the link does not work (refused or malformed token).
      if (error instanceof ApiError && error.status === HTTP_BAD_REQUEST) {
        onLinkRefused();
        return;
      }
      setError("root.server", { type: "server", message: GENERAL_ERROR });
      return;
    }

    // Step 7: the API revoked every session of the account (RN06), so sign out locally too.
    clearSessionToken();
    queryClient.clear();
    await navigate({ to: "/auth/sign-in", search: { reset: "success" }, replace: true });
  };

  return (
    <>
      <CardHeader>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Reset your password</h1>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
          <FieldGroup>
            <FormTextField
              id="password"
              label="New password"
              type="password"
              autoComplete="new-password"
              description={PASSWORD_HINT}
              error={errors.password?.message}
              {...register("password")}
            />
            <FormTextField
              id="password-confirmation"
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              error={errors.passwordConfirmation?.message}
              {...register("passwordConfirmation")}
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
              {isSubmitting ? "Resetting…" : "Reset password"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </>
  );
}

function InvalidLink() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The form is gone or never showed: move focus to the heading so keyboard and screen reader
  // users hear the state.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <>
      <CardHeader>
        <h1 ref={headingRef} tabIndex={-1} className={HEADING_CLASS}>
          This link is invalid or has expired.
        </h1>
      </CardHeader>
      <CardContent>
        <TextLink to="/auth/forgot-password">Request a new link</TextLink>
      </CardContent>
    </>
  );
}
