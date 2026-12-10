import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@repo/ui/components/alert";
import { Button } from "@repo/ui/components/button";
import { CardContent, CardDescription, CardHeader } from "@repo/ui/components/card";
import { FieldGroup } from "@repo/ui/components/field";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useDocumentTitle } from "../hooks/use-document-title";
import { useSignUp } from "../hooks/use-sign-up";
import { emailField, nameField, newPasswordField } from "../lib/auth-fields";
import { PASSWORD_HINT } from "../lib/password-policy";
import { getValidationErrors } from "../lib/validation-error";
import { FormTextField } from "./form-text-field";
import { TextLink } from "./text-link";

const signUpSchema = z.object({
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
  email: emailField(),
  password: newPasswordField(),
});

type SignUpFormInput = z.input<typeof signUpSchema>;
type SignUpFormOutput = z.output<typeof signUpSchema>;
type SignUpField = keyof SignUpFormInput;

const FIELDS: readonly SignUpField[] = ["firstName", "lastName", "email", "password"];
const GENERAL_ERROR = "Something went wrong. Please try again.";

function isSignUpField(field: string): field is SignUpField {
  return (FIELDS as readonly string[]).includes(field);
}

/** /auth/sign-up: creates the account, then shows "Check your email". */
export function SignUpPage() {
  useDocumentTitle("Create your account");
  const [sentTo, setSentTo] = useState<string | null>(null);

  return sentTo ? <CheckYourEmail email={sentTo} /> : <SignUpForm onSignedUp={setSentTo} />;
}

function SignUpForm({ onSignedUp }: { onSignedUp: (email: string) => void }) {
  const signUp = useSignUp();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormInput, unknown, SignUpFormOutput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { firstName: "", lastName: "", email: "", password: "" },
  });

  const onSubmit = async (values: SignUpFormOutput) => {
    try {
      await signUp.mutateAsync(values);
      onSignedUp(values.email);
    } catch (error) {
      const fieldErrors = getValidationErrors(error)?.filter(({ field }) => isSignUpField(field));
      if (!fieldErrors?.length) {
        setError("root.server", { type: "server", message: GENERAL_ERROR });
        return;
      }
      fieldErrors.forEach(({ field, message }, index) => {
        if (isSignUpField(field)) {
          setError(field, { type: "server", message }, { shouldFocus: index === 0 });
        }
      });
    }
  };

  return (
    <>
      <CardHeader>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Create your account</h1>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <form noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
          <FieldGroup>
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <FormTextField
                id="first-name"
                label="First name"
                autoComplete="given-name"
                error={errors.firstName?.message}
                {...register("firstName")}
              />
              <FormTextField
                id="last-name"
                label="Last name"
                autoComplete="family-name"
                error={errors.lastName?.message}
                {...register("lastName")}
              />
            </div>
            <FormTextField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              error={errors.email?.message}
              {...register("email")}
            />
            <FormTextField
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              description={PASSWORD_HINT}
              error={errors.password?.message}
              {...register("password")}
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
              {isSubmitting ? "Creating account…" : "Create account"}
            </Button>
          </FieldGroup>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          <span>Already have an account?</span> <TextLink to="/auth/sign-in">Sign in</TextLink>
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
    <CardHeader className="gap-2">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl font-semibold tracking-tight text-balance outline-none"
      >
        Check your email
      </h1>
      <CardDescription className="text-base text-pretty">
        We sent a confirmation link to{" "}
        <span className="font-medium wrap-anywhere text-foreground">{email}</span>. The link expires
        in 24 hours.
      </CardDescription>
    </CardHeader>
  );
}
