import { SignInPage } from "#components/sign-in-page";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { redirectIfSignedIn } from "../../lib/route-guards";

/**
 * `?reset=success` comes only from /auth/reset-password after a reset (009-reset-password) and
 * shows the success message. Any other value counts as absent.
 */
const signInSearchSchema = z.object({
  reset: z.literal("success").optional().catch(undefined),
});

export const Route = createFileRoute("/auth/sign-in")({
  validateSearch: signInSearchSchema,
  // RN08: a valid session goes to /app.
  beforeLoad: redirectIfSignedIn,
  component: SignInPage,
});
